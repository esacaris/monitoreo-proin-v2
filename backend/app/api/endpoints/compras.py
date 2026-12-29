"""Endpoints de Compras y Servicios"""
from datetime import date
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.security import get_current_active_user
from app.core.permissions import ADMINISTRATIVOS, exigir_proyecto, obtener_o_404
from app.db.session import get_db
from app.models.user import User
from app.models.compra import SolicitudCompra, SeguimientoCompra
from app.schemas.compra import SolicitudCompraCreate, SolicitudCompra as SolCompraSchema, ActualizarEtapa

router = APIRouter()

FLUJO_BIENES = [
    "emision_oficio", "igi", "vicerrectorado", "dga", "abastecimiento",
    "presupuesto", "planificacion", "estudio_mercado", "emision_orden",
    "recepcion_almacen", "conformidad"
]

FLUJO_SERVICIOS = [
    "emision_oficio", "igi", "vicerrectorado", "dga", "abastecimiento",
    "presupuesto", "planificacion", "estudio_mercado", "emision_orden",
    "informe_culminacion", "conformidad"
]

@router.get("/proyecto/{proyecto_id}", response_model=List[SolCompraSchema])
def list_compras(proyecto_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(proyecto_id, current_user, db)
    return db.query(SolicitudCompra).filter(SolicitudCompra.proyecto_id == proyecto_id).order_by(SolicitudCompra.id.desc()).all()


@router.get("/{solicitud_id}", response_model=SolCompraSchema)
def get_compra(solicitud_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    sol = obtener_o_404(db, SolicitudCompra, solicitud_id, "Solicitud")
    exigir_proyecto(sol.proyecto_id, current_user, db)
    return sol


def crear_solicitud(db: Session, datos: dict) -> SolicitudCompra:
    """Crea la solicitud con todas las etapas de su flujo (sin confirmar la transacción)."""
    sol = SolicitudCompra(**{**datos, "etapa_actual": "emision_oficio", "estado": "en_tramite"})
    db.add(sol)
    db.flush()

    flujo = FLUJO_BIENES if datos["tipo"] == "bien" else FLUJO_SERVICIOS
    for i, oficina in enumerate(flujo, 1):
        db.add(SeguimientoCompra(
            solicitud_id=sol.id, oficina=oficina, orden=i,
            estado="en_revision" if i == 1 else "pendiente",
            fecha_ingreso=date.today() if i == 1 else None,
        ))
    return sol


@router.post("/", response_model=SolCompraSchema, status_code=201)
def create_solicitud(sol_in: SolicitudCompraCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(sol_in.proyecto_id, current_user, db, roles=ADMINISTRATIVOS)
    sol = crear_solicitud(db, sol_in.dict())
    db.commit()
    db.refresh(sol)
    return sol


@router.put("/{solicitud_id}/etapa/{oficina}", response_model=SolCompraSchema)
def actualizar_etapa(
    solicitud_id: int,
    oficina: str,
    etapa_data: ActualizarEtapa,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Aprobar o rechazar la etapa actual del trámite."""
    sol = obtener_o_404(db, SolicitudCompra, solicitud_id, "Solicitud")
    exigir_proyecto(sol.proyecto_id, current_user, db, roles=ADMINISTRATIVOS)
    if oficina != sol.etapa_actual:
        raise HTTPException(400, detail="Solo se puede actualizar la etapa actual")
    if sol.estado in ("completada", "rechazada", "cancelada"):
        raise HTTPException(400, detail="El trámite ya está cerrado")

    seg = next((x for x in sol.seguimientos if x.oficina.value == oficina), None)
    if not seg:
        raise HTTPException(404, detail="Etapa no encontrada")
    for campo, valor in etapa_data.dict(exclude_unset=True).items():
        setattr(seg, campo, valor)

    if etapa_data.estado == "aprobado":
        hoy = date.today()
        seg.fecha_salida = hoy
        seg.dias_transcurridos = (hoy - seg.fecha_ingreso).days if seg.fecha_ingreso else None
        siguiente = next((x for x in sol.seguimientos if x.orden == seg.orden + 1), None)
        if siguiente:
            siguiente.estado = "en_revision"
            siguiente.fecha_ingreso = hoy
            sol.etapa_actual = siguiente.oficina.value
        else:
            sol.estado = "completada"
            sol.fecha_conformidad = hoy
    elif etapa_data.estado == "rechazado":
        sol.estado = "rechazada"

    for tramite in sol.tramites:  # avisa a quien envió el trámite
        tramite.aviso_usuario = True

    db.commit()
    db.refresh(sol)
    return sol
