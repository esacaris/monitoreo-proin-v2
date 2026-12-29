"""
Endpoints de Tareas Diarias - GIMAECC
"""
from typing import List, Optional
from datetime import date, datetime
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from sqlalchemy import and_

from app.core.security import get_current_active_user
from app.core.permissions import es_miembro, exigir_proyecto
from app.db.session import get_db
from app.models.proyecto import Proyecto
from app.models.user import User, UserRole
from app.models.daily_task import TareaDiaria, EstadoTarea
from app.services import nextcloud_client as nc
from app.utils.archivos import leer_con_limite, nombre_seguro
from app.schemas.daily_task import (
    TareaDiariaCreate, TareaDiariaUpdate, TareaDiaria as TareaSchema,
    CumplimientoUpdate, RevisionUpdate, TareaResumen
)

router = APIRouter()


@router.post("/", response_model=TareaSchema, status_code=201)
def crear_tarea(
    tarea_in: TareaDiariaCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Crear tarea diaria (IP o Monitor)."""
    if current_user.role not in [UserRole.MONITOR, UserRole.INVESTIGADOR_PRINCIPAL]:
        raise HTTPException(403, detail="Solo el IP puede asignar tareas")
    exigir_proyecto(tarea_in.proyecto_id, current_user, db)
    if not es_miembro(db.get(User, tarea_in.asignado_a_id), tarea_in.proyecto_id, db):
        raise HTTPException(400, detail="La persona asignada no pertenece a este proyecto")

    tarea = TareaDiaria(**tarea_in.model_dump(), asignado_por_id=current_user.id)
    db.add(tarea)
    db.commit()
    db.refresh(tarea)
    return tarea


@router.get("/fecha/{fecha}", response_model=List[TareaSchema])
def tareas_por_fecha(
    fecha: date,
    proyecto_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Tareas de un día. Monitor ve todas; IP ve las de su proyecto; asistente ve las suyas."""
    q = db.query(TareaDiaria).filter(TareaDiaria.fecha == fecha)

    if current_user.role == UserRole.MONITOR:
        if proyecto_id:
            q = q.filter(TareaDiaria.proyecto_id == proyecto_id)
    elif current_user.role == UserRole.INVESTIGADOR_PRINCIPAL:
        q = q.filter(TareaDiaria.proyecto_id == current_user.proyecto_id)
    else:
        q = q.filter(TareaDiaria.asignado_a_id == current_user.id)

    return q.order_by(TareaDiaria.prioridad).all()


@router.get("/mis-tareas", response_model=List[TareaSchema])
def mis_tareas(
    pendientes_only: bool = False,
    fecha: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Tareas asignadas al usuario logueado."""
    q = db.query(TareaDiaria).filter(TareaDiaria.asignado_a_id == current_user.id)
    if fecha:
        q = q.filter(TareaDiaria.fecha == fecha)
    if pendientes_only:
        q = q.filter(TareaDiaria.estado.in_([EstadoTarea.pendiente, EstadoTarea.en_progreso]))
    return q.order_by(TareaDiaria.fecha.desc()).limit(50).all()


@router.get("/equipo/{proyecto_id}/hoy", response_model=List[TareaSchema])
def tareas_equipo_hoy(
    proyecto_id: int,
    fecha: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Tareas del equipo de hoy (vista del IP)."""
    if current_user.role not in [UserRole.MONITOR, UserRole.INVESTIGADOR_PRINCIPAL]:
        raise HTTPException(403, detail="Sin permiso")
    exigir_proyecto(proyecto_id, current_user, db)
    today = fecha or date.today()
    return db.query(TareaDiaria).filter(
        and_(TareaDiaria.proyecto_id == proyecto_id, TareaDiaria.fecha == today)
    ).all()


@router.put("/{tarea_id}/cumplir")
async def marcar_cumplimiento(
    tarea_id: int,
    cumplida: bool = Form(...),
    comentario: Optional[str] = Form(None),
    evidencia: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Asistente marca cumplimiento y puede subir evidencia a Nextcloud."""
    tarea = db.query(TareaDiaria).filter(TareaDiaria.id == tarea_id).first()
    if not tarea:
        raise HTTPException(404, detail="Tarea no encontrada")
    if tarea.asignado_a_id != current_user.id:
        raise HTTPException(403, detail="No es tu tarea")

    if tarea.revisada and tarea.aprobada:
        raise HTTPException(400, detail="La tarea ya fue aprobada")
    tarea.revisada = False
    tarea.aprobada = None
    tarea.cumplida = cumplida
    tarea.estado = EstadoTarea.completada if cumplida else EstadoTarea.no_cumplida
    tarea.fecha_cumplimiento = datetime.utcnow()
    tarea.comentario_cumplimiento = comentario

    aviso = None
    if evidencia and evidencia.filename:
        contenido = await leer_con_limite(evidencia)
        nombre = nombre_seguro(evidencia.filename)
        proyecto = db.get(Proyecto, tarea.proyecto_id)
        guardado = False
        if proyecto and proyecto.nextcloud_carpeta and current_user.nextcloud_username:
            ruta = nc.get_upload_path_for_tarea(proyecto.nextcloud_carpeta, "evidencia", f"tarea_{tarea.id}_{nombre}")
            guardado = nc.upload_file(ruta, contenido, current_user.nextcloud_username, current_user.nextcloud_password or "")
            if guardado:
                tarea.evidencia_nextcloud_path = ruta
                tarea.evidencia_nombre = nombre
        if not guardado:
            aviso = "La tarea se registró, pero la evidencia NO se pudo guardar en Nextcloud."

    db.commit()
    return {"ok": True, "estado": tarea.estado, "aviso": aviso}


@router.put("/{tarea_id}/revisar")
def revisar_tarea(
    tarea_id: int,
    revision: RevisionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """IP revisa y aprueba/rechaza tarea completada."""
    if current_user.role not in [UserRole.MONITOR, UserRole.INVESTIGADOR_PRINCIPAL]:
        raise HTTPException(403, detail="Sin permiso")

    tarea = db.query(TareaDiaria).filter(TareaDiaria.id == tarea_id).first()
    if not tarea:
        raise HTTPException(404, detail="Tarea no encontrada")
    exigir_proyecto(tarea.proyecto_id, current_user, db)
    if tarea.estado not in (EstadoTarea.completada, EstadoTarea.no_cumplida):
        raise HTTPException(400, detail="La tarea aún no fue reportada")

    tarea.revisada = True
    tarea.aprobada = revision.aprobada
    tarea.comentario_revision = revision.comentario

    db.commit()
    return {"ok": True, "aprobada": tarea.aprobada}


@router.get("/resumen/{proyecto_id}", response_model=TareaResumen)
def resumen_cumplimiento(
    proyecto_id: int,
    fecha_inicio: Optional[date] = None,
    fecha_fin: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Resumen de cumplimiento de tareas por período."""
    exigir_proyecto(proyecto_id, current_user, db)

    q = db.query(TareaDiaria).filter(TareaDiaria.proyecto_id == proyecto_id)
    if fecha_inicio:
        q = q.filter(TareaDiaria.fecha >= fecha_inicio)
    if fecha_fin:
        q = q.filter(TareaDiaria.fecha <= fecha_fin)

    tareas = q.all()
    total = len(tareas)
    completadas = sum(1 for t in tareas if t.estado == EstadoTarea.completada)
    no_cumplidas = sum(1 for t in tareas if t.estado == EstadoTarea.no_cumplida)
    pendientes = sum(1 for t in tareas if t.estado == EstadoTarea.pendiente)

    return TareaResumen(
        total=total,
        completadas=completadas,
        no_cumplidas=no_cumplidas,
        pendientes=pendientes,
        porcentaje_cumplimiento=round(completadas / total * 100, 1) if total > 0 else 0,
    )


@router.delete("/{tarea_id}", status_code=204)
def eliminar_tarea(
    tarea_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Eliminar tarea (IP o Monitor)."""
    if current_user.role not in [UserRole.MONITOR, UserRole.INVESTIGADOR_PRINCIPAL]:
        raise HTTPException(403, detail="Sin permiso")
    tarea = db.query(TareaDiaria).filter(TareaDiaria.id == tarea_id).first()
    if not tarea:
        raise HTTPException(404, detail="Tarea no encontrada")
    exigir_proyecto(tarea.proyecto_id, current_user, db)
    db.delete(tarea)
    db.commit()
