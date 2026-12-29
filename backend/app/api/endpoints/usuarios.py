"""
Endpoints de gestión de usuarios - GIMAECC
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_current_active_user, get_current_monitor, get_password_hash
from app.core.permissions import exigir_proyecto
from app.db.session import get_db
from app.models.user import User, UserRole
from app.schemas.user import UserCreate, User as UserSchema, UserUpdate

router = APIRouter()


@router.get("/", response_model=List[UserSchema])
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_monitor),
):
    """Listar todos los usuarios (solo Monitor)."""
    return db.query(User).all()


@router.get("/proyecto/{proyecto_id}", response_model=List[UserSchema])
def list_users_by_proyecto(
    proyecto_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Equipo del proyecto (lo necesita quien asigna tareas y órdenes)."""
    exigir_proyecto(proyecto_id, current_user, db)
    return db.query(User).filter(User.proyecto_id == proyecto_id, User.is_active.is_(True)).order_by(User.username).all()


@router.post("/", response_model=UserSchema, status_code=201)
def create_user(
    user_in: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_monitor),
):
    """Crear nuevo usuario (solo Monitor)."""
    if db.query(User).filter(User.email == user_in.email).first():
        raise HTTPException(400, detail="Email ya registrado")
    if db.query(User).filter(User.username == user_in.username).first():
        raise HTTPException(400, detail="Username ya registrado")

    user = User(
        email=user_in.email,
        username=user_in.username,
        full_name=user_in.full_name,
        hashed_password=get_password_hash(user_in.password),
        role=user_in.role,
        proyecto_id=user_in.proyecto_id,
        nextcloud_username=user_in.nextcloud_username,
        nextcloud_password=user_in.nextcloud_password,
        carpeta_tecnica=user_in.carpeta_tecnica,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.put("/{user_id}", response_model=UserSchema)
def update_user(
    user_id: int,
    user_in: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_monitor),
):
    """Actualizar usuario (solo Monitor)."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, detail="Usuario no encontrado")

    data = user_in.model_dump(exclude_unset=True)
    if user.id == current_user.id and (data.get("is_active") is False or data.get("role", user.role) != user.role):
        raise HTTPException(400, detail="No puede desactivar ni cambiar el rol de su propia cuenta")
    if "password" in data:
        data["hashed_password"] = get_password_hash(data.pop("password"))

    for field, value in data.items():
        setattr(user, field, value)

    db.commit()
    db.refresh(user)
    return user


@router.delete("/{user_id}", status_code=204)
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_monitor),
):
    """Desactivar usuario (solo Monitor)."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, detail="Usuario no encontrado")
    if user.id == current_user.id:
        raise HTTPException(400, detail="No puede desactivar su propia cuenta")
    user.is_active = False
    db.commit()
