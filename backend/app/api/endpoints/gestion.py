"""Indicadores de gestión: estado de cada proyecto y pendientes de decisión."""
from datetime import date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.endpoints.ordenes import calcular_alertas
from app.core.permissions import GESTORES, exigir_rol, ids_de_proyectos
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.models.compra import SolicitudCompra
from app.models.daily_task import EstadoTarea, TareaDiaria
from app.models.gasto import Gasto, ProgramacionFinanciera
from app.models.hito import Hito, IndicadorHito
from app.models.informe import InformeHito
from app.models.orden_servicio import OrdenServicio
from app.models.proyecto import Proyecto
from app.models.tramite import Tramite
from app.models.user import User, UserRole

router = APIRouter()


def _proyectos(user: User, db: Session):
    q = db.query(Proyecto)
    ids = ids_de_proyectos(user, db)
    if ids is not None:
        q = q.filter(Proyecto.id.in_(ids))
    return q.order_by(Proyecto.codigo).all()


def _suma(db: Session, columna, *filtros) -> float:
    return float(db.query(func.coalesce(func.sum(columna), 0)).filter(*filtros).scalar() or 0)


def _pct(parte: float, total: float):
    return round(parte * 100 / total, 1) if total else None


def resumen_proyecto(p: Proyecto, db: Session, hoy: date) -> dict:
    hitos = db.query(Hito).filter(Hito.proyecto_id == p.id).all()
    atrasados = [h for h in hitos if h.fecha_fin and h.fecha_fin < hoy
                 and h.estado != "cerrado" and (h.porcentaje_avance_hito or 0) < 100]
    avance_fisico = round(sum(h.porcentaje_avance_hito or 0 for h in hitos) / len(hitos), 1) if hitos else None
    duracion = (p.fecha_fin - p.fecha_inicio).days
    avance_temporal = max(0, min(100, round((hoy - p.fecha_inicio).days * 100 / duracion))) if duracion > 0 else 0

    programado = _suma(db, ProgramacionFinanciera.monto_programado, ProgramacionFinanciera.proyecto_id == p.id)
    if not programado:
        programado = float(db.query(func.coalesce(func.sum(IndicadorHito.presupuesto_total), 0))
                           .join(Hito).filter(Hito.proyecto_id == p.id).scalar() or 0)
    ejecutado = _suma(db, Gasto.importe_total, Gasto.proyecto_id == p.id)

    ordenes = db.query(OrdenServicio).filter(OrdenServicio.proyecto_id == p.id, OrdenServicio.estado == "activo").all()
    alertas = [calcular_alertas(o)["alerta"] for o in ordenes]
    vencidas = alertas.count("vencido")
    por_vencer = sum(1 for a in alertas if a in ("critico", "nuevo_servicio", "proximo"))

    informes_pend = (db.query(InformeHito).join(Hito)
                     .filter(Hito.proyecto_id == p.id, InformeHito.estado == "en_revision").count())
    tareas = db.query(TareaDiaria).filter(
        TareaDiaria.proyecto_id == p.id, TareaDiaria.fecha >= hoy - timedelta(days=30), TareaDiaria.fecha <= hoy).all()
    cumplidas = sum(1 for t in tareas if t.estado == EstadoTarea.completada)
    compras = db.query(SolicitudCompra).filter(
        SolicitudCompra.proyecto_id == p.id, SolicitudCompra.estado == "en_tramite").count()

    criticos, avisos = [], []
    if atrasados:
        criticos.append(f"{len(atrasados)} hito(s) atrasado(s)")
    if vencidas:
        criticos.append(f"{vencidas} orden(es) de servicio vencida(s)")
    if programado and ejecutado > programado:
        criticos.append("El gasto supera lo programado")
    if por_vencer:
        avisos.append(f"{por_vencer} orden(es) por vencer")
    if not hitos:
        avisos.append("Sin hitos registrados: no se puede medir el avance")
    elif avance_temporal - avance_fisico > 20:
        avisos.append(f"Avance físico {avance_fisico}% frente a {avance_temporal}% del plazo")
    if informes_pend:
        avisos.append(f"{informes_pend} informe(s) esperan revisión")

    return {
        "id": p.id, "codigo": p.codigo, "titulo": p.titulo,
        "estado": p.estado.value if p.estado else None,
        "avance_fisico": avance_fisico, "avance_temporal": avance_temporal,
        "presupuesto_programado": programado, "presupuesto_ejecutado": ejecutado,
        "ejecucion_pct": _pct(ejecutado, programado),
        "hitos_total": len(hitos), "hitos_atrasados": len(atrasados),
        "ordenes_vencidas": vencidas, "ordenes_por_vencer": por_vencer,
        "informes_pendientes": informes_pend,
        "cumplimiento_tareas_30d": _pct(cumplidas, len(tareas)),
        "compras_en_tramite": compras,
        "semaforo": "rojo" if criticos else "ambar" if avisos else "verde",
        "motivos": criticos + avisos,
    }


@router.get("/panel")
def panel(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_rol(current_user, GESTORES)
    proyectos = _proyectos(current_user, db)
    filas = [resumen_proyecto(p, db, date.today()) for p in proyectos]
    ids = [p.id for p in proyectos]
    por_rol = dict(db.query(User.role, func.count(User.id))
                   .filter(User.is_active.is_(True), User.proyecto_id.in_(ids)).group_by(User.role).all())
    return {"proyectos": filas, "personal": {r.value: n for r, n in por_rol.items()}}


@router.get("/pendientes")
def pendientes(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    """Todo lo que espera una decisión del IP o Monitor, en una sola bandeja."""
    exigir_rol(current_user, GESTORES)
    codigos = {p.id: p.codigo for p in _proyectos(current_user, db)}
    ids = list(codigos)
    nombres = {u.id: u.full_name or u.username for u in db.query(User).all()}
    items = []

    for o in db.query(OrdenServicio).filter(
            OrdenServicio.proyecto_id.in_(ids), OrdenServicio.estado == "activo",
            OrdenServicio.conformidad_ip.is_(None)):
        # Solo cuando ya hay sustento que revisar
        if o.doc_informe_path or o.doc_data_bruta_path or o.doc_original_path:
            items.append({"tipo": "orden", "id": o.id, "proyecto": codigos[o.proyecto_id],
                          "titulo": f"Orden {o.numero_orden or o.id}: {o.descripcion}",
                          "autor": nombres.get(o.asistente_id), "ruta": "/ordenes", "proyecto_id": o.proyecto_id})
    for inf, hito in db.query(InformeHito, Hito).join(Hito).filter(
            Hito.proyecto_id.in_(ids), InformeHito.estado == "en_revision"):
        items.append({"tipo": "informe", "id": inf.id, "proyecto": codigos[hito.proyecto_id],
                      "titulo": f"Informe {inf.numero_informe or inf.id} (hito {hito.numero_hito})",
                      "autor": nombres.get(inf.autor_id), "ruta": "/informes", "proyecto_id": hito.proyecto_id})
    for t in db.query(TareaDiaria).filter(
            TareaDiaria.proyecto_id.in_(ids), TareaDiaria.estado == EstadoTarea.completada,
            TareaDiaria.revisada.is_(False)):
        items.append({"tipo": "tarea", "id": t.id, "proyecto": codigos[t.proyecto_id],
                      "titulo": t.descripcion, "autor": nombres.get(t.asignado_a_id), "ruta": "/tareas",
                      "proyecto_id": t.proyecto_id})
    if current_user.role == UserRole.MONITOR:
        for tr in db.query(Tramite).filter(Tramite.proyecto_id.in_(ids), Tramite.estado == "enviado"):
            items.insert(0, {"tipo": "trámite", "id": tr.id, "proyecto": codigos[tr.proyecto_id],
                             "titulo": tr.asunto, "autor": nombres.get(tr.creado_por_id),
                             "ruta": f"/tramites?ver={tr.id}", "proyecto_id": tr.proyecto_id})
    return items
