"""Envío y seguimiento de trámites entre el área usuaria y los Monitores."""
import os
import uuid
from datetime import date
from typing import List, Literal, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.endpoints.compras import crear_solicitud
from app.core.config import settings
from app.core.permissions import GESTORES, exigir_proyecto, ids_de_proyectos, obtener_o_404
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.models.tramite import Tramite, TramiteAdjunto, TramiteEvento
from app.models.user import User, UserRole
from app.utils.archivos import leer_con_limite, nombre_seguro

router = APIRouter()
MAX_ADJUNTOS = 10


def es_monitor(user: User) -> bool:
    return user.role == UserRole.MONITOR


def visibles(db: Session, user: User):
    """Monitor: todos. IP y administrativo: los de su proyecto. Técnico: los suyos."""
    q = db.query(Tramite)
    ids = ids_de_proyectos(user, db)
    if ids is not None:
        q = q.filter(Tramite.proyecto_id.in_(ids))
    if user.role == UserRole.ASISTENTE_TECNICO:
        q = q.filter(Tramite.creado_por_id == user.id)
    return q


def obtener(db: Session, user: User, tramite_id: int) -> Tramite:
    t = obtener_o_404(db, Tramite, tramite_id, "Trámite")
    if not visibles(db, user).filter(Tramite.id == t.id).first():
        raise HTTPException(403, detail="No tiene acceso a este trámite")
    return t


def estado_actual(t: Tramite) -> str:
    """Una vez aceptado, el resultado lo marca el flujo de compras."""
    if t.compra and t.compra.estado in ("completada", "rechazada"):
        return "atendido" if t.compra.estado == "completada" else "rechazado"
    return t.estado


def resumen(t: Tramite) -> dict:
    etapa = None
    if t.compra and estado_actual(t) == "en_tramite":
        seg = next((s for s in t.compra.seguimientos if s.oficina.value == t.compra.etapa_actual), None)
        etapa = {"oficina": t.compra.etapa_actual, "desde": seg.fecha_ingreso if seg else None}
    return {
        "id": t.id, "tipo": t.tipo, "asunto": t.asunto, "estado": estado_actual(t),
        "proyecto_id": t.proyecto_id, "proyecto": t.proyecto.codigo,
        "creado_por_id": t.creado_por_id, "creado_por": t.creado_por.full_name,
        "created_at": t.created_at, "updated_at": t.updated_at, "etapa": etapa,
        "aviso_monitor": t.aviso_monitor, "aviso_usuario": t.aviso_usuario,
    }


def detalle(t: Tramite) -> dict:
    compra = None
    if t.compra:
        compra = {
            "id": t.compra.id, "etapa_actual": t.compra.etapa_actual,
            "etapas": [
                {"oficina": s.oficina.value, "orden": s.orden, "estado": s.estado.value,
                 "fecha_ingreso": s.fecha_ingreso, "fecha_salida": s.fecha_salida,
                 "observaciones": s.observaciones}
                for s in sorted(t.compra.seguimientos, key=lambda s: s.orden)
            ],
        }
    return {
        **resumen(t),
        "compra": compra,
        "eventos": [
            {"id": e.id, "accion": e.accion, "mensaje": e.mensaje, "autor": e.autor.full_name,
             "created_at": e.created_at,
             "adjuntos": [{"id": a.id, "nombre": a.nombre, "tamano": a.tamano} for a in e.adjuntos]}
            for e in t.eventos
        ],
    }


async def leer_adjuntos(archivos: List[UploadFile]):
    """Valida todos los archivos antes de escribir ninguno."""
    if len(archivos) > MAX_ADJUNTOS:
        raise HTTPException(400, detail=f"Máximo {MAX_ADJUNTOS} archivos por envío")
    return [(nombre_seguro(a.filename), await leer_con_limite(a)) for a in archivos]


def registrar(db: Session, t: Tramite, user: User, accion: str, mensaje: Optional[str], adjuntos):
    evento = TramiteEvento(autor_id=user.id, accion=accion, mensaje=(mensaje or "").strip() or None)
    t.eventos.append(evento)
    carpeta = os.path.join(settings.UPLOAD_DIR, "tramites", str(t.id))
    for nombre, contenido in adjuntos:
        os.makedirs(carpeta, exist_ok=True)
        ruta = os.path.join(carpeta, f"{uuid.uuid4().hex}_{nombre}")
        with open(ruta, "wb") as destino:
            destino.write(contenido)
        evento.adjuntos.append(TramiteAdjunto(nombre=nombre, ruta=ruta, tamano=len(contenido)))
    if es_monitor(user):
        t.aviso_usuario, t.aviso_monitor = True, False
    else:
        t.aviso_monitor = True


@router.get("/")
def listar(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    return [resumen(t) for t in visibles(db, current_user).order_by(Tramite.updated_at.desc(), Tramite.id.desc())]


@router.get("/avisos")
def avisos(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    """Cantidad de trámites con novedades sin leer, para el contador del menú."""
    q = visibles(db, current_user)
    if es_monitor(current_user):
        q = q.filter(Tramite.aviso_monitor.is_(True))
    else:
        q = q.filter(Tramite.aviso_usuario.is_(True), Tramite.creado_por_id == current_user.id)
    return {"total": q.count()}


@router.post("/", status_code=201)
async def crear(
    proyecto_id: int = Form(...),
    tipo: Literal["servicio", "bien"] = Form(...),
    asunto: str = Form(..., min_length=3, max_length=200),
    mensaje: str = Form(..., min_length=1, max_length=10000),
    archivos: List[UploadFile] = File([]),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    exigir_proyecto(proyecto_id, current_user, db)
    adjuntos = await leer_adjuntos(archivos)
    t = Tramite(proyecto_id=proyecto_id, creado_por_id=current_user.id, tipo=tipo, asunto=asunto.strip())
    db.add(t)
    db.flush()
    registrar(db, t, current_user, "enviado", mensaje, adjuntos)
    db.commit()
    db.refresh(t)
    return detalle(t)


@router.get("/{tramite_id}")
def ver(tramite_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    """Abrir un trámite marca las novedades como leídas."""
    t = obtener(db, current_user, tramite_id)
    campo = "aviso_monitor" if es_monitor(current_user) else (
        "aviso_usuario" if t.creado_por_id == current_user.id else None)
    if campo and getattr(t, campo):
        # leer no cuenta como cambio: se conserva updated_at
        db.query(Tramite).filter(Tramite.id == t.id).update({campo: False, "updated_at": t.updated_at})
        db.commit()
        db.refresh(t)
    return detalle(t)


@router.post("/{tramite_id}/responder")
async def responder(
    tramite_id: int,
    accion: Literal["comentar", "observar", "aceptar", "rechazar", "reenviar"] = Form(...),
    mensaje: str = Form("", max_length=10000),
    archivos: List[UploadFile] = File([]),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    t = obtener(db, current_user, tramite_id)
    estado = estado_actual(t)

    if accion in ("observar", "aceptar", "rechazar"):
        if not es_monitor(current_user):
            raise HTTPException(403, detail="Solo un Monitor puede revisar el trámite")
        permitidos = ("enviado",) if accion != "rechazar" else ("enviado", "observado")
        if estado not in permitidos:
            raise HTTPException(400, detail="El trámite ya no admite esa acción")
        if accion != "aceptar" and not mensaje.strip():
            raise HTTPException(400, detail="Escriba el motivo")
    elif accion == "reenviar":
        if t.creado_por_id != current_user.id and current_user.role not in GESTORES:
            raise HTTPException(403, detail="Solo quien lo envió o el IP pueden reenviarlo")
        if estado != "observado":
            raise HTTPException(400, detail="Solo se reenvía un trámite observado")
    elif not mensaje.strip() and not archivos:
        raise HTTPException(400, detail="Escriba un mensaje o adjunte un archivo")

    adjuntos = await leer_adjuntos(archivos)
    if accion == "aceptar":
        compra = crear_solicitud(db, {
            "proyecto_id": t.proyecto_id, "tipo": t.tipo, "descripcion": t.asunto, "fecha_solicitud": date.today()})
        t.compra = compra
        t.estado = "en_tramite"
    elif accion == "observar":
        t.estado = "observado"
    elif accion == "rechazar":
        t.estado = "rechazado"
    elif accion == "reenviar":
        t.estado = "enviado"

    nombres = {"comentar": "mensaje", "observar": "observado", "aceptar": "aceptado",
               "rechazar": "rechazado", "reenviar": "reenviado"}
    registrar(db, t, current_user, nombres[accion], mensaje, adjuntos)
    db.commit()
    db.refresh(t)
    return detalle(t)


@router.get("/adjunto/{adjunto_id}")
def descargar(adjunto_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    adjunto = obtener_o_404(db, TramiteAdjunto, adjunto_id, "Adjunto")
    evento = db.get(TramiteEvento, adjunto.evento_id)
    obtener(db, current_user, evento.tramite_id)
    if not os.path.isfile(adjunto.ruta):
        raise HTTPException(404, detail="El archivo ya no existe en el servidor")
    return FileResponse(adjunto.ruta, filename=adjunto.nombre, media_type="application/octet-stream")
