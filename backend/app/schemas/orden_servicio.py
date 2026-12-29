from pydantic import BaseModel, Field
from typing import Literal, Optional
from datetime import date, datetime, timedelta


class OrdenServicioCreate(BaseModel):
    proyecto_id: int
    asistente_id: int
    numero_orden: Optional[str] = None
    siaf: Optional[str] = None
    descripcion: str
    tipo_asistente: Literal['administrativo', 'tecnico']
    fecha_inicio: date
    duracion_dias: int = Field(30, ge=1, le=730)
    observaciones: Optional[str] = None


class OrdenServicioUpdate(BaseModel):
    numero_orden: Optional[str] = None
    siaf: Optional[str] = None
    descripcion: Optional[str] = None
    fecha_inicio: Optional[date] = None
    duracion_dias: Optional[int] = Field(None, ge=1, le=730)
    observaciones: Optional[str] = None


class ConformidadUpdate(BaseModel):
    aprobada: bool
    comentario: Optional[str] = None


class DocumentoOrdenUpdate(BaseModel):
    doc_informe_path: Optional[str] = None
    doc_data_bruta_path: Optional[str] = None
    doc_original_path: Optional[str] = None
    doc_nombre: Optional[str] = None


class OrdenServicio(BaseModel):
    id: int
    proyecto_id: int
    asistente_id: int
    numero_orden: Optional[str] = None
    siaf: Optional[str] = None
    descripcion: str
    tipo_asistente: str
    fecha_inicio: date
    duracion_dias: int
    estado: str
    conformidad_ip: Optional[bool] = None
    fecha_conformidad: Optional[datetime] = None
    comentario_ip: Optional[str] = None
    revisado_por_id: Optional[int] = None
    doc_informe_path: Optional[str] = None
    doc_data_bruta_path: Optional[str] = None
    doc_original_path: Optional[str] = None
    doc_nombre: Optional[str] = None
    observaciones: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    # Campos calculados (no en BD)
    fecha_fin: Optional[date] = None
    dias_restantes: Optional[int] = None
    alerta: Optional[str] = None  # 'critico' | 'proximo' | 'nuevo_servicio' | None

    class Config:
        from_attributes = True
