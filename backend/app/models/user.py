"""
Modelo de Usuario - GIMAECC UNJBG
"""
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Enum, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import enum

from app.db.session import Base


class UserRole(str, enum.Enum):
    MONITOR = "monitor"
    INVESTIGADOR_PRINCIPAL = "investigador_principal"
    ASISTENTE_ADMINISTRATIVO = "asistente_administrativo"
    ASISTENTE_TECNICO = "asistente_tecnico"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    username = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String)
    role = Column(Enum(UserRole), default=UserRole.ASISTENTE_TECNICO, nullable=False)
    is_active = Column(Boolean, default=True)
    is_superuser = Column(Boolean, default=False)

    # Vínculo con proyecto (NULL para monitor = acceso global)
    proyecto_id = Column(Integer, ForeignKey("proyectos.id"), nullable=True)

    # Nextcloud
    nextcloud_username = Column(String)
    nextcloud_password = Column(String)
    carpeta_tecnica = Column(String)  # Tecnico_1, Tecnico_2, etc.

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    proyectos = relationship("EquipoProyecto", back_populates="usuario")
    tareas_asignadas = relationship("TareaDiaria", foreign_keys="TareaDiaria.asignado_a_id", back_populates="asignado_a")
    tareas_creadas = relationship("TareaDiaria", foreign_keys="TareaDiaria.asignado_por_id", back_populates="asignado_por")
    procesamientos = relationship("ProcesamientoDatos", back_populates="usuario")
    ordenes_servicio = relationship("OrdenServicio", foreign_keys="OrdenServicio.asistente_id", back_populates="asistente")
