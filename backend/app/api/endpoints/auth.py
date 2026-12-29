"""
Endpoints de Autenticación
"""
import time
from collections import defaultdict
from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import (
    create_access_token,
    get_password_hash,
    verify_password,
    get_current_active_user
)
from app.db.session import get_db
from app.models.user import User
from app.schemas.user import User as UserSchema, Token, CambioPassword

router = APIRouter()


# No existe registro público: las cuentas las crea un Monitor en /usuarios.
_INTENTOS: dict = defaultdict(list)
MAX_INTENTOS, VENTANA_SEG = 8, 300


@router.post("/login", response_model=Token)
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    """Login de usuario"""
    ahora = time.monotonic()
    clave = form_data.username.lower()
    _INTENTOS[clave] = [t for t in _INTENTOS[clave] if ahora - t < VENTANA_SEG]
    if len(_INTENTOS[clave]) >= MAX_INTENTOS:
        raise HTTPException(status_code=429, detail="Demasiados intentos. Espere unos minutos.")

    # Buscar usuario por username
    user = db.query(User).filter(User.username == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        _INTENTOS[clave].append(ahora)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales incorrectas",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Usuario inactivo"
        )

    _INTENTOS.pop(clave, None)

    # Crear token de acceso
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": str(user.id)}, expires_delta=access_token_expires
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_role": user.role.value if hasattr(user.role, 'value') else user.role,
        "user_id": user.id,
        "proyecto_id": user.proyecto_id,
    }


@router.get("/me", response_model=UserSchema)
def get_current_user_info(current_user: User = Depends(get_current_active_user)):
    """Obtener información del usuario actual"""
    return current_user


@router.post("/cambiar-password", status_code=status.HTTP_204_NO_CONTENT)
def cambiar_password(
    data: CambioPassword,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if not verify_password(data.actual, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="La contraseña actual no es correcta")
    current_user.hashed_password = get_password_hash(data.nueva)
    db.commit()
