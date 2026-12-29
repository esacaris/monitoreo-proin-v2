"""
Endpoints Nextcloud - Explorador de archivos GIMAECC
"""
from typing import Optional
from urllib.parse import quote
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.core.security import get_current_active_user
from app.core.permissions import exigir_proyecto
from app.db.session import get_db
from app.utils.archivos import leer_con_limite, nombre_seguro
from app.models.user import User, UserRole
from app.models.proyecto import Proyecto

router = APIRouter()


def _get_nc_creds(current_user: User, db: Session):
    """Obtener credenciales Nextcloud del usuario."""
    if not current_user.nextcloud_username or not current_user.nextcloud_password:
        raise HTTPException(400, detail="Usuario sin credenciales Nextcloud configuradas")
    return current_user.nextcloud_username, current_user.nextcloud_password


@router.get("/listar")
def listar_archivos(
    path: str = Query("/", description="Ruta en Nextcloud"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Listar archivos y carpetas en una ruta de Nextcloud."""
    username, password = _get_nc_creds(current_user, db)
    from app.services import nextcloud_client as nc
    items = nc.list_files(path, username, password)
    return {"path": path, "items": items, "count": len(items)}


@router.get("/proyecto/{proyecto_id}/estructura")
def estructura_proyecto(
    proyecto_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Obtener estructura de carpetas del proyecto en Nextcloud."""
    exigir_proyecto(proyecto_id, current_user, db)
    proyecto = db.query(Proyecto).filter(Proyecto.id == proyecto_id).first()
    if not proyecto:
        raise HTTPException(404, detail="Proyecto no encontrado")
    if not proyecto.nextcloud_carpeta:
        raise HTTPException(400, detail="Proyecto sin carpeta Nextcloud configurada")

    username, password = _get_nc_creds(current_user, db)
    from app.services import nextcloud_client as nc

    root_path = proyecto.nextcloud_carpeta
    items = nc.list_files(root_path, username, password)

    return {
        "proyecto": proyecto.titulo,
        "carpeta_raiz": root_path,
        "items": items,
    }


@router.get("/proyecto/{proyecto_id}/listar")
def listar_en_proyecto(
    proyecto_id: int,
    subpath: str = Query("", description="Subcarpeta dentro del proyecto"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Listar archivos en una subcarpeta del proyecto."""
    exigir_proyecto(proyecto_id, current_user, db)
    proyecto = db.query(Proyecto).filter(Proyecto.id == proyecto_id).first()
    if not proyecto or not proyecto.nextcloud_carpeta:
        raise HTTPException(404, detail="Proyecto o carpeta no encontrada")

    username, password = _get_nc_creds(current_user, db)
    from app.services import nextcloud_client as nc

    full_path = f"{proyecto.nextcloud_carpeta}/{subpath}".rstrip('/')
    items = nc.list_files(full_path, username, password)
    return {"path": full_path, "items": items}


@router.post("/subir")
async def subir_archivo(
    path: str = Query(..., description="Ruta destino en Nextcloud"),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Subir archivo a Nextcloud."""
    username, password = _get_nc_creds(current_user, db)
    from app.services import nextcloud_client as nc

    content = await leer_con_limite(file)
    nombre = nombre_seguro(file.filename)
    remote_path = f"{path}/{nombre}".replace("//", "/")
    success = nc.upload_file(remote_path, content, username, password)

    if not success:
        raise HTTPException(500, detail="Error al subir archivo a Nextcloud")

    return {"ok": True, "path": remote_path, "filename": nombre}


@router.get("/descargar")
def descargar_archivo(
    path: str = Query(..., description="Ruta del archivo en Nextcloud"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Descargar archivo desde Nextcloud (proxy)."""
    username, password = _get_nc_creds(current_user, db)
    from app.services import nextcloud_client as nc

    content = nc.download_file(path, username, password)
    if content is None:
        raise HTTPException(404, detail="Archivo no encontrado en Nextcloud")

    filename = quote(nombre_seguro(path.rsplit('/', 1)[-1]))
    return Response(
        content=content,
        media_type="application/octet-stream",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{filename}"},
    )


@router.delete("/eliminar")
def eliminar_archivo(
    path: str = Query(..., description="Ruta a eliminar"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Eliminar archivo en Nextcloud (solo IP o Monitor)."""
    if current_user.role not in [UserRole.MONITOR, UserRole.INVESTIGADOR_PRINCIPAL]:
        raise HTTPException(403, detail="Sin permiso para eliminar archivos")
    username, password = _get_nc_creds(current_user, db)
    from app.services import nextcloud_client as nc
    if not nc.delete_file(path, username, password):
        raise HTTPException(502, detail="Nextcloud no pudo eliminar el elemento")
    return {"ok": True}
