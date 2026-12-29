"""
Endpoints Procesamiento de Datos de Caracterización - GIMAECC
"""
from typing import List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session

from app.core.security import get_current_active_user
from app.core.permissions import exigir_proyecto
from app.db.session import get_db
from app.utils.archivos import leer_con_limite
from app.models.user import User, UserRole
from app.models.procesamiento import ProcesamientoDatos
from app.models.proyecto import Proyecto

router = APIRouter()


def _save_result(db, proyecto_id, usuario_id, tecnica, resultado, archivo_entrada, parametros):
    proc = ProcesamientoDatos(
        proyecto_id=proyecto_id,
        usuario_id=usuario_id,
        tecnica=tecnica,
        archivo_entrada=archivo_entrada or "",
        resultado_resumen={k: v for k, v in resultado.items() if not k.endswith("_base64")},
        parametros=parametros or {},
    )
    db.add(proc)
    db.commit()
    db.refresh(proc)
    return proc


@router.post("/uv-vis/bandgap")
async def procesar_uvvis(
    proyecto_id: int = Form(...),
    transition: str = Form("direct"),
    e_min: float = Form(None),
    e_max: float = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Calcular bandgap desde datos UV-Vis por método Tauc Plot."""
    exigir_proyecto(proyecto_id, current_user, db)
    content = await leer_con_limite(file)
    from app.services.data_processors.uvvis import process_uvvis
    result = process_uvvis(content, transition=transition, e_min=e_min, e_max=e_max)
    if "error" in result:
        raise HTTPException(400, detail=result["error"])

    _save_result(db, proyecto_id, current_user.id, "uvvis", result, file.filename,
                  {"transition": transition, "e_min": e_min, "e_max": e_max})
    return result


@router.post("/xrd/convertir")
async def convertir_xrd(
    proyecto_id: int = Form(...),
    do_williamson_hall: bool = Form(False),
    wavelength_nm: float = Form(0.154056, gt=0),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Convertir XRDML a XY y detectar picos. Opcionalmente análisis Williamson-Hall."""
    exigir_proyecto(proyecto_id, current_user, db)
    content = await leer_con_limite(file)
    from app.services.data_processors.xrd import process_xrd
    result = process_xrd(content, file.filename, do_williamson_hall=do_williamson_hall,
                         wavelength_nm=wavelength_nm)
    if "error" in result:
        raise HTTPException(400, detail=result["error"])

    _save_result(db, proyecto_id, current_user.id, "xrd", result, file.filename,
                  {"do_williamson_hall": do_williamson_hall, "wavelength_nm": wavelength_nm})

    # Subir archivo XY a Nextcloud si el usuario tiene credenciales
    if current_user.nextcloud_username and "xy_file_base64" in result:
        try:
            import base64
            from app.services import nextcloud_client as nc
            proyecto = db.query(Proyecto).filter(Proyecto.id == proyecto_id).first()
            if proyecto and proyecto.nextcloud_carpeta and current_user.carpeta_tecnica:
                xy_bytes = base64.b64decode(result["xy_file_base64"])
                remote_path = nc.get_upload_path_analizada(
                    proyecto.nextcloud_carpeta,
                    current_user.carpeta_tecnica,
                    result["xy_filename"]
                )
                if nc.upload_file(remote_path, xy_bytes,
                                  current_user.nextcloud_username,
                                  current_user.nextcloud_password or ""):
                    result["nextcloud_path"] = remote_path
        except Exception:
            pass

    return result


@router.post("/electroquimica/lsv")
async def procesar_lsv(
    proyecto_id: int = Form(...),
    area_cm2: float = Form(1.0),
    ref_she_offset: float = Form(0.0),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Procesar LSV y calcular sobrepotencial a 10 mA/cm²."""
    exigir_proyecto(proyecto_id, current_user, db)
    content = await leer_con_limite(file)
    from app.services.data_processors.electrochimica import process_lsv
    result = process_lsv(content, area_cm2=area_cm2, ref_she_offset=ref_she_offset)
    if "error" in result:
        raise HTTPException(400, detail=result["error"])
    _save_result(db, proyecto_id, current_user.id, "lsv", result, file.filename,
                  {"area_cm2": area_cm2})
    return result


@router.post("/electroquimica/cv")
async def procesar_cv(
    proyecto_id: int = Form(...),
    area_cm2: float = Form(1.0, gt=0),
    scan_rate_mV_s: float = Form(10.0, gt=0),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Procesar CV y calcular ECSA/Cdl."""
    exigir_proyecto(proyecto_id, current_user, db)
    content = await leer_con_limite(file)
    from app.services.data_processors.electrochimica import process_cv
    result = process_cv(content, area_cm2=area_cm2, scan_rate_mV_s=scan_rate_mV_s)
    if "error" in result:
        raise HTTPException(400, detail=result["error"])
    _save_result(db, proyecto_id, current_user.id, "cv", result, file.filename, {"area_cm2": area_cm2, "scan_rate_mV_s": scan_rate_mV_s})
    return result


@router.post("/electroquimica/eis")
async def procesar_eis(
    proyecto_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Procesar EIS y generar diagrama Nyquist con Rct."""
    exigir_proyecto(proyecto_id, current_user, db)
    content = await leer_con_limite(file)
    from app.services.data_processors.electrochimica import process_eis
    result = process_eis(content)
    if "error" in result:
        raise HTTPException(400, detail=result["error"])
    _save_result(db, proyecto_id, current_user.id, "eis", result, file.filename, {})
    return result


@router.post("/electroquimica/tafel")
async def procesar_tafel(
    proyecto_id: int = Form(...),
    eta_min: float = Form(-0.3),
    eta_max: float = Form(0.3),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Calcular pendiente de Tafel."""
    exigir_proyecto(proyecto_id, current_user, db)
    content = await leer_con_limite(file)
    from app.services.data_processors.electrochimica import process_tafel
    result = process_tafel(content, eta_min=eta_min, eta_max=eta_max)
    if "error" in result:
        raise HTTPException(400, detail=result["error"])
    _save_result(db, proyecto_id, current_user.id, "tafel", result, file.filename,
                  {"eta_min": eta_min, "eta_max": eta_max})
    return result


@router.get("/historial/{proyecto_id}")
def historial_procesamientos(
    proyecto_id: int,
    tecnica: str = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Historial de procesamientos de un proyecto."""
    exigir_proyecto(proyecto_id, current_user, db)
    q = db.query(ProcesamientoDatos).filter(ProcesamientoDatos.proyecto_id == proyecto_id)
    if tecnica:
        q = q.filter(ProcesamientoDatos.tecnica == tecnica)
    return q.order_by(ProcesamientoDatos.created_at.desc()).limit(50).all()
