"""
Endpoints de Órdenes de Servicio — Seguimiento mensual con SIAF y conformidades
"""
from typing import List, Optional
from datetime import date, datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_

from app.core.security import get_current_active_user
from app.db.session import get_db
from app.models.user import User, UserRole
from app.models.orden_servicio import OrdenServicio
from app.schemas.orden_servicio import (
    OrdenServicioCreate, OrdenServicioUpdate, OrdenServicio as OrdenSchema,
    ConformidadUpdate, DocumentoOrdenUpdate,
)
from app.services.nextcloud_client import get_client

router = APIRouter()


def calcular_alertas(orden: OrdenServicio) -> dict:
    """Calcular fecha_fin, dias_restantes y alerta."""
    fecha_fin = orden.fecha_inicio + timedelta(days=orden.duracion_dias)
    hoy = date.today()
    dias_restantes = (fecha_fin - hoy).days

    alerta = None
    if orden.estado == 'activo':
        if dias_restantes <= 0:
            alerta = 'vencido'
        elif dias_restantes <= 7:
            alerta = 'critico'       # ≤7 días: alerta roja
        elif dias_restantes <= 15:
            alerta = 'nuevo_servicio'  # ≤15 días: solicitar siguiente orden
        elif dias_restantes <= 20:
            alerta = 'proximo'       # ≤20 días: recordatorio

    return {
        'fecha_fin': fecha_fin,
        'dias_restantes': dias_restantes,
        'alerta': alerta,
    }


def enrich_orden(orden: OrdenServicio) -> OrdenSchema:
    datos = calcular_alertas(orden)
    schema = OrdenSchema.model_validate(orden)
    schema.fecha_fin = datos['fecha_fin']
    schema.dias_restantes = datos['dias_restantes']
    schema.alerta = datos['alerta']
    return schema


def check_access(proyecto_id: int, user: User):
    if user.role == UserRole.MONITOR:
        return True
    if user.proyecto_id != proyecto_id:
        raise HTTPException(status_code=403, detail="Sin acceso a este proyecto")
    return True


@router.post("/", response_model=OrdenSchema, status_code=status.HTTP_201_CREATED)
def create_orden(
    data: OrdenServicioCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Crear nueva orden de servicio (Admin o IP)."""
    check_access(data.proyecto_id, current_user)
    if current_user.role not in [UserRole.MONITOR, UserRole.INVESTIGADOR_PRINCIPAL, UserRole.ASISTENTE_ADMINISTRATIVO]:
        raise HTTPException(status_code=403, detail="Sin permiso para crear órdenes")

    orden = OrdenServicio(**data.model_dump())
    db.add(orden)
    db.commit()
    db.refresh(orden)
    return enrich_orden(orden)


@router.get("/proyecto/{proyecto_id}", response_model=List[OrdenSchema])
def list_ordenes_proyecto(
    proyecto_id: int,
    tipo_asistente: Optional[str] = None,
    estado: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Listar órdenes de un proyecto (IP/Monitor ven todas, asistentes ven las propias)."""
    check_access(proyecto_id, current_user)

    q = db.query(OrdenServicio).filter(OrdenServicio.proyecto_id == proyecto_id)

    # Asistente solo ve sus propias órdenes
    if current_user.role in [UserRole.ASISTENTE_ADMINISTRATIVO, UserRole.ASISTENTE_TECNICO]:
        q = q.filter(OrdenServicio.asistente_id == current_user.id)

    if tipo_asistente:
        q = q.filter(OrdenServicio.tipo_asistente == tipo_asistente)
    if estado:
        q = q.filter(OrdenServicio.estado == estado)

    ordenes = q.order_by(OrdenServicio.fecha_inicio.desc()).all()
    return [enrich_orden(o) for o in ordenes]


@router.get("/mis-ordenes", response_model=List[OrdenSchema])
def mis_ordenes(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Órdenes propias del asistente en sesión."""
    ordenes = db.query(OrdenServicio).filter(
        OrdenServicio.asistente_id == current_user.id,
        OrdenServicio.estado != 'suspendido',
    ).order_by(OrdenServicio.fecha_inicio.desc()).all()
    return [enrich_orden(o) for o in ordenes]


@router.get("/alertas/{proyecto_id}", response_model=List[OrdenSchema])
def alertas_proyecto(
    proyecto_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Órdenes activas con alerta (vencido, critico, nuevo_servicio, proximo)."""
    check_access(proyecto_id, current_user)

    ordenes = db.query(OrdenServicio).filter(
        OrdenServicio.proyecto_id == proyecto_id,
        OrdenServicio.estado == 'activo',
    ).all()

    resultado = []
    for o in ordenes:
        enriched = enrich_orden(o)
        if enriched.alerta is not None:
            resultado.append(enriched)

    return resultado


@router.get("/{id}", response_model=OrdenSchema)
def get_orden(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    orden = db.query(OrdenServicio).filter(OrdenServicio.id == id).first()
    if not orden:
        raise HTTPException(status_code=404, detail="Orden no encontrada")
    check_access(orden.proyecto_id, current_user)
    return enrich_orden(orden)


@router.put("/{id}", response_model=OrdenSchema)
def update_orden(
    id: int,
    data: OrdenServicioUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Actualizar datos de la orden (Admin o IP)."""
    orden = db.query(OrdenServicio).filter(OrdenServicio.id == id).first()
    if not orden:
        raise HTTPException(status_code=404, detail="Orden no encontrada")
    check_access(orden.proyecto_id, current_user)

    for field, value in data.model_dump(exclude_none=True).items():
        setattr(orden, field, value)
    db.commit()
    db.refresh(orden)
    return enrich_orden(orden)


@router.put("/{id}/conformidad", response_model=OrdenSchema)
def dar_conformidad(
    id: int,
    data: ConformidadUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """IP o Monitor dan conformidad a la orden (aprueba o rechaza)."""
    orden = db.query(OrdenServicio).filter(OrdenServicio.id == id).first()
    if not orden:
        raise HTTPException(status_code=404, detail="Orden no encontrada")
    check_access(orden.proyecto_id, current_user)

    if current_user.role not in [UserRole.MONITOR, UserRole.INVESTIGADOR_PRINCIPAL]:
        raise HTTPException(status_code=403, detail="Solo el IP o Monitor pueden dar conformidad")

    orden.conformidad_ip = data.aprobada
    orden.fecha_conformidad = datetime.now()
    orden.comentario_ip = data.comentario
    orden.revisado_por_id = current_user.id
    if data.aprobada:
        orden.estado = 'completado'
    db.commit()
    db.refresh(orden)
    return enrich_orden(orden)


@router.put("/{id}/subir-documento", response_model=OrdenSchema)
async def subir_documento_orden(
    id: int,
    tipo_doc: str = Form(...),  # 'informe' | 'data_bruta' | 'original'
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Asistente sube documento de sustento (informe, data bruta, original)."""
    orden = db.query(OrdenServicio).filter(OrdenServicio.id == id).first()
    if not orden:
        raise HTTPException(status_code=404, detail="Orden no encontrada")
    check_access(orden.proyecto_id, current_user)

    if current_user.role not in [UserRole.ASISTENTE_ADMINISTRATIVO, UserRole.ASISTENTE_TECNICO]:
        raise HTTPException(status_code=403, detail="Solo asistentes pueden subir documentos de orden")

    try:
        nc = get_client()
        # Path en Nextcloud: Administrativo/2026/Ordenes/orden_{id}/{tipo}/{filename}
        from datetime import date as dt
        year = orden.fecha_inicio.year
        path = f"Administrativo/{year}/Ordenes/Orden_{orden.numero_orden or id}/{tipo_doc}/{file.filename}"
        content = await file.read()
        nc.upload(path, content)

        if tipo_doc == 'informe':
            orden.doc_informe_path = path
        elif tipo_doc == 'data_bruta':
            orden.doc_data_bruta_path = path
        elif tipo_doc == 'original':
            orden.doc_original_path = path
        orden.doc_nombre = file.filename

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al subir a Nextcloud: {str(e)}")

    db.commit()
    db.refresh(orden)
    return enrich_orden(orden)


@router.put("/{id}/suspender", response_model=OrdenSchema)
def suspender_orden(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Suspender el servicio — no se generarán más órdenes ni alertas."""
    orden = db.query(OrdenServicio).filter(OrdenServicio.id == id).first()
    if not orden:
        raise HTTPException(status_code=404, detail="Orden no encontrada")
    check_access(orden.proyecto_id, current_user)

    if current_user.role not in [UserRole.MONITOR, UserRole.INVESTIGADOR_PRINCIPAL, UserRole.ASISTENTE_ADMINISTRATIVO]:
        raise HTTPException(status_code=403, detail="Sin permiso para suspender servicio")

    orden.estado = 'suspendido'
    db.commit()
    db.refresh(orden)
    return enrich_orden(orden)


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_orden(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    orden = db.query(OrdenServicio).filter(OrdenServicio.id == id).first()
    if not orden:
        raise HTTPException(status_code=404, detail="Orden no encontrada")
    check_access(orden.proyecto_id, current_user)

    if current_user.role not in [UserRole.MONITOR, UserRole.INVESTIGADOR_PRINCIPAL]:
        raise HTTPException(status_code=403, detail="Sin permiso")

    db.delete(orden)
    db.commit()
