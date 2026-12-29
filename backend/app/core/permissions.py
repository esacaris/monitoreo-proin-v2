"""Control de acceso centralizado: todos los endpoints pasan por aquí."""
from typing import Optional, Set
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.proyecto import EquipoProyecto, Proyecto
from app.models.user import User, UserRole

GESTORES = (UserRole.MONITOR, UserRole.INVESTIGADOR_PRINCIPAL)
ADMINISTRATIVOS = GESTORES + (UserRole.ASISTENTE_ADMINISTRATIVO,)


def ids_de_proyectos(user: User, db: Session) -> Optional[Set[int]]:
    """Proyectos visibles para el usuario. None significa todos (Monitor)."""
    if user.role == UserRole.MONITOR:
        return None
    ids = {m.proyecto_id for m in db.query(EquipoProyecto).filter(EquipoProyecto.usuario_id == user.id)}
    if user.proyecto_id:
        ids.add(user.proyecto_id)
    return ids


def exigir_rol(user: User, roles, detalle: str = "Su rol no permite esta acción") -> None:
    if user.role not in roles:
        raise HTTPException(403, detail=detalle)


def exigir_proyecto(proyecto_id: int, user: User, db: Session, roles=None) -> None:
    """El usuario debe pertenecer al proyecto y, si se indica, tener uno de los roles."""
    ids = ids_de_proyectos(user, db)
    if ids is not None and proyecto_id not in ids:
        raise HTTPException(403, detail="No tiene acceso a este proyecto")
    if roles:
        exigir_rol(user, roles)
    if db.get(Proyecto, proyecto_id) is None:
        raise HTTPException(404, detail="Proyecto no encontrado")


def es_miembro(usuario: Optional[User], proyecto_id: int, db: Session) -> bool:
    if usuario is None or not usuario.is_active:
        return False
    ids = ids_de_proyectos(usuario, db)
    return ids is None or proyecto_id in ids


def obtener_o_404(db: Session, modelo, id_: int, nombre: str = "Registro"):
    obj = db.get(modelo, id_)
    if obj is None:
        raise HTTPException(404, detail=f"{nombre} no encontrado")
    return obj
