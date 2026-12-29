"""
Endpoints de Órdenes de Servicio — Seguimiento mensual con SIAF y conformidades
"""
from typing import List, Optional
from datetime import date, datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_

from app.core.security import get_current_active_user
from app.core.permissions import ADMINISTRATIVOS, GESTORES, es_miembro, exigir_proyecto, obtener_o_404
from app.db.session import get_db
from app.models.user import User, UserRole
from app.models.orden_servicio import OrdenServicio
from app.schemas.orden_servicio import (
    OrdenServicioCreate, OrdenServicioUpdate, OrdenServicio as OrdenSchema,
    ConformidadUpdate,
)
from app.services import nextcloud_client as nc
from app.utils.archivos import leer_con_limite, nombre_seguro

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


def obtener_orden(id: int, user: User, db: Session, roles=None) -> OrdenServicio:
    """Orden accesible para el usuario; un asistente técnico solo ve las suyas."""
    orden = obtener_o_404(db, OrdenServicio, id, "Orden")
    exigir_proyecto(orden.proyecto_id, user, db, roles=roles)
    if user.role == UserRole.ASISTENTE_TECNICO and orden.asistente_id != user.id:
        raise HTTPException(403, detail="Esta orden pertenece a otro asistente")
    return orden


@router.post("/", response_model=OrdenSchema, status_code=status.HTTP_201_CREATED)
def create_orden(
    data: OrdenServicioCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Crear nueva orden de servicio (Monitor, IP o Asist. Administrativo)."""
    exigir_proyecto(data.proyecto_id, current_user, db, roles=ADMINISTRATIVOS)
    asistente = db.get(User, data.asistente_id)
    if not es_miembro(asistente, data.proyecto_id, db):
        raise HTTPException(400, detail="El asistente no pertenece a este proyecto")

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
    """El técnico ve las propias; Monitor, IP y Asist. Administrativo ven todas."""
    exigir_proyecto(proyecto_id, current_user, db)

    q = db.query(OrdenServicio).filter(OrdenServicio.proyecto_id == proyecto_id)

    if current_user.role == UserRole.ASISTENTE_TECNICO:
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
    """Órdenes activas con alerta (quien gestiona el pedido o da el VB)."""
    exigir_proyecto(proyecto_id, current_user, db, roles=ADMINISTRATIVOS)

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
def get_orden(id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    return enrich_orden(obtener_orden(id, current_user, db))


@router.put("/{id}", response_model=OrdenSchema)
def update_orden(
    id: int,
    data: OrdenServicioUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    orden = obtener_orden(id, current_user, db, roles=ADMINISTRATIVOS)
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(orden, field, value)
    db.commit()
    db.refresh(orden)
    return enrich_orden(orden)


@router.post("/{id}/renovar", response_model=OrdenSchema, status_code=201)
def renovar_orden(id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    """Crea el siguiente servicio a continuación del actual, para no dejar días sin cobertura."""
    orden = obtener_orden(id, current_user, db, roles=ADMINISTRATIVOS)
    if orden.estado == "suspendido":
        raise HTTPException(400, detail="El servicio está suspendido")
    inicio = orden.fecha_inicio + timedelta(days=orden.duracion_dias)
    ya = db.query(OrdenServicio).filter(
        OrdenServicio.asistente_id == orden.asistente_id,
        OrdenServicio.proyecto_id == orden.proyecto_id,
        OrdenServicio.fecha_inicio >= inicio,
        OrdenServicio.estado != "suspendido",
    ).first()
    if ya:
        raise HTTPException(400, detail="Este servicio ya tiene una orden siguiente")
    nueva = OrdenServicio(
        proyecto_id=orden.proyecto_id, asistente_id=orden.asistente_id,
        descripcion=orden.descripcion, tipo_asistente=orden.tipo_asistente,
        fecha_inicio=inicio, duracion_dias=orden.duracion_dias,
    )
    db.add(nueva)
    db.commit()
    db.refresh(nueva)
    return enrich_orden(nueva)


@router.put("/{id}/conformidad", response_model=OrdenSchema)
def dar_conformidad(
    id: int,
    data: ConformidadUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """IP o Monitor dan conformidad a la orden (aprueba u observa)."""
    orden = obtener_orden(id, current_user, db, roles=GESTORES)
    if orden.estado == "suspendido":
        raise HTTPException(400, detail="El servicio está suspendido")
    orden.conformidad_ip = data.aprobada
    orden.fecha_conformidad = datetime.now()
    orden.comentario_ip = data.comentario
    orden.revisado_por_id = current_user.id
    orden.estado = "completado" if data.aprobada else "activo"
    db.commit()
    db.refresh(orden)
    return enrich_orden(orden)


CAMPOS_DOC = {"informe": "doc_informe_path", "data_bruta": "doc_data_bruta_path", "original": "doc_original_path"}


@router.put("/{id}/subir-documento", response_model=OrdenSchema)
async def subir_documento_orden(
    id: int,
    tipo_doc: str = Form(...),  # 'informe' | 'data_bruta' | 'original'
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Sube un documento de sustento a la carpeta Nextcloud del proyecto."""
    orden = obtener_orden(id, current_user, db)
    if current_user.role not in GESTORES and orden.asistente_id != current_user.id:
        raise HTTPException(403, detail="Solo el asistente de la orden puede subir su sustento")
    if tipo_doc not in CAMPOS_DOC:
        raise HTTPException(400, detail="Tipo de documento no válido")
    if not current_user.nextcloud_username or not current_user.nextcloud_password:
        raise HTTPException(400, detail="Su usuario no tiene credenciales Nextcloud configuradas")

    nombre = nombre_seguro(file.filename)
    carpeta = orden.proyecto.nextcloud_carpeta or f"Proyecto_{orden.proyecto_id}"
    numero = nombre_seguro(orden.numero_orden or str(orden.id))
    path = f"{carpeta}/Administrativo/{orden.fecha_inicio.year}/Ordenes/Orden_{numero}/{tipo_doc}/{nombre}"
    contenido = await leer_con_limite(file)
    if not nc.upload_file(path, contenido, current_user.nextcloud_username, current_user.nextcloud_password):
        raise HTTPException(502, detail="Nextcloud no aceptó el archivo. Verifique la conexión y sus credenciales.")

    setattr(orden, CAMPOS_DOC[tipo_doc], path)
    orden.doc_nombre = nombre
    if orden.conformidad_ip is False:  # sustento corregido: vuelve a revisión
        orden.conformidad_ip = None
    db.commit()
    db.refresh(orden)
    return enrich_orden(orden)


@router.put("/{id}/suspender", response_model=OrdenSchema)
def suspender_orden(id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    """Suspender el servicio — no se generarán más órdenes ni alertas."""
    orden = obtener_orden(id, current_user, db, roles=ADMINISTRATIVOS)
    orden.estado = "suspendido"
    db.commit()
    db.refresh(orden)
    return enrich_orden(orden)


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_orden(id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    orden = obtener_orden(id, current_user, db, roles=GESTORES)
    db.delete(orden)
    db.commit()
