"""
Modelo de Tareas Diarias - GIMAECC
"""
from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, Date, Time, Enum, ForeignKey
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.db.session import Base
import enum


class PrioridadTarea(str, enum.Enum):
    alta = "alta"
    media = "media"
    baja = "baja"


class EstadoTarea(str, enum.Enum):
    pendiente = "pendiente"
    en_progreso = "en_progreso"
    completada = "completada"
    no_cumplida = "no_cumplida"


class TareaDiaria(Base):
    __tablename__ = "tareas_diarias"

    id = Column(Integer, primary_key=True, index=True)
    proyecto_id = Column(Integer, ForeignKey("proyectos.id"), nullable=False)
    asignado_por_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    asignado_a_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    fecha = Column(Date, nullable=False)
    descripcion = Column(Text, nullable=False)
    objetivo_relacionado = Column(String)
    prioridad = Column(Enum(PrioridadTarea), default=PrioridadTarea.media)
    estado = Column(Enum(EstadoTarea), default=EstadoTarea.pendiente)
    hora_limite = Column(Time)

    # Cumplimiento (completado por el asistente)
    cumplida = Column(Boolean, default=False)
    fecha_cumplimiento = Column(DateTime(timezone=True))
    comentario_cumplimiento = Column(Text)

    # Evidencia en Nextcloud
    evidencia_nextcloud_path = Column(String)
    evidencia_nombre = Column(String)

    # Revisión del investigador principal
    revisada = Column(Boolean, default=False)
    aprobada = Column(Boolean)
    comentario_revision = Column(Text)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    proyecto = relationship("Proyecto", back_populates="tareas_diarias")
    asignado_por = relationship("User", foreign_keys=[asignado_por_id], back_populates="tareas_creadas")
    asignado_a = relationship("User", foreign_keys=[asignado_a_id], back_populates="tareas_asignadas")
