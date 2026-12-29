"""
Schemas de Usuario - GIMAECC
"""
from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime

from app.models.user import UserRole


class UserBase(BaseModel):
    email: EmailStr
    username: str
    full_name: Optional[str] = None
    role: UserRole = UserRole.ASISTENTE_TECNICO
    proyecto_id: Optional[int] = None
    nextcloud_username: Optional[str] = None
    carpeta_tecnica: Optional[str] = None


class UserCreate(UserBase):
    password: str = Field(min_length=8)
    nextcloud_password: Optional[str] = None


class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    password: Optional[str] = Field(None, min_length=8)
    is_active: Optional[bool] = None
    role: Optional[UserRole] = None
    proyecto_id: Optional[int] = None
    nextcloud_username: Optional[str] = None
    nextcloud_password: Optional[str] = None
    carpeta_tecnica: Optional[str] = None


class UserInDB(UserBase):
    id: int
    is_active: bool
    is_superuser: bool
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class User(UserInDB):
    pass


class Token(BaseModel):
    access_token: str
    token_type: str
    user_role: str
    user_id: int
    proyecto_id: Optional[int] = None


class TokenData(BaseModel):
    user_id: Optional[int] = None


class CambioPassword(BaseModel):
    actual: str
    nueva: str = Field(min_length=8, max_length=72)
