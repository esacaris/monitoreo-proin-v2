from pydantic import BaseModel
from typing import Literal, Optional
from datetime import date, time, datetime


class TareaDiariaCreate(BaseModel):
    proyecto_id: int
    asignado_a_id: int
    fecha: date
    descripcion: str
    objetivo_relacionado: Optional[str] = None
    prioridad: Literal["alta", "media", "baja"] = "media"
    hora_limite: Optional[time] = None


class TareaDiariaUpdate(BaseModel):
    descripcion: Optional[str] = None
    prioridad: Optional[str] = None
    hora_limite: Optional[time] = None
    estado: Optional[str] = None


class CumplimientoUpdate(BaseModel):
    cumplida: bool
    comentario: Optional[str] = None


class RevisionUpdate(BaseModel):
    aprobada: bool
    comentario: Optional[str] = None


class TareaDiaria(BaseModel):
    id: int
    proyecto_id: int
    asignado_por_id: int
    asignado_a_id: int
    fecha: date
    descripcion: str
    objetivo_relacionado: Optional[str] = None
    prioridad: str
    estado: str
    hora_limite: Optional[time] = None
    cumplida: bool
    fecha_cumplimiento: Optional[datetime] = None
    comentario_cumplimiento: Optional[str] = None
    evidencia_nextcloud_path: Optional[str] = None
    evidencia_nombre: Optional[str] = None
    revisada: bool
    aprobada: Optional[bool] = None
    comentario_revision: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class TareaResumen(BaseModel):
    total: int
    completadas: int
    no_cumplidas: int
    pendientes: int
    porcentaje_cumplimiento: float
