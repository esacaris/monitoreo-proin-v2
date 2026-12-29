"""
Schemas de Proyecto
"""
from pydantic import BaseModel, model_validator
from typing import Optional, List
from datetime import date, datetime

from app.models.proyecto import EstadoProyecto


class EquipoProyectoBase(BaseModel):
    nombre: str
    rol: str
    dedicacion_horas: Optional[int] = None
    dedicacion_porcentaje: Optional[int] = None


class EquipoProyectoCreate(EquipoProyectoBase):
    usuario_id: int


class EquipoProyecto(EquipoProyectoBase):
    id: int
    proyecto_id: int
    usuario_id: int
    created_at: datetime

    class Config:
        from_attributes = True


class ProyectoBase(BaseModel):
    codigo: str
    titulo: str
    linea_investigacion: Optional[str] = None
    facultad: Optional[str] = None
    laboratorio: Optional[str] = None
    objetivo_general: Optional[str] = None
    justificacion: Optional[str] = None
    fecha_inicio: date
    fecha_fin: date
    estado: EstadoProyecto = EstadoProyecto.EN_EJECUCION


class ProyectoCreate(ProyectoBase):
    equipo: Optional[List[EquipoProyectoCreate]] = []

    @model_validator(mode="after")
    def fechas_coherentes(self):
        if self.fecha_fin <= self.fecha_inicio:
            raise ValueError("La fecha de fin debe ser posterior al inicio")
        return self


class ProyectoUpdate(BaseModel):
    titulo: Optional[str] = None
    linea_investigacion: Optional[str] = None
    facultad: Optional[str] = None
    laboratorio: Optional[str] = None
    objetivo_general: Optional[str] = None
    justificacion: Optional[str] = None
    fecha_inicio: Optional[date] = None
    fecha_fin: Optional[date] = None
    estado: Optional[EstadoProyecto] = None


class Proyecto(ProyectoBase):
    id: int
    archivo_proyecto_url: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    equipo: List[EquipoProyecto] = []

    class Config:
        from_attributes = True


class ProyectoList(BaseModel):
    """Schema simplificado para listado de proyectos"""
    id: int
    codigo: str
    titulo: str
    estado: str
    fecha_inicio: date
    fecha_fin: date

    class Config:
        from_attributes = True
