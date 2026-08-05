"""
Modelo de Órdenes de Servicio - Seguimiento mensual con SIAF
"""
from sqlalchemy import Column, Integer, String, Boolean, Date, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.db.session import Base


class OrdenServicio(Base):
    __tablename__ = "ordenes_servicio"

    id = Column(Integer, primary_key=True, index=True)
    proyecto_id = Column(Integer, ForeignKey("proyectos.id"), nullable=False)
    asistente_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    # Identificación
    numero_orden = Column(String(100))          # N° de orden de servicio
    siaf = Column(String(100))                  # N° SIAF
    descripcion = Column(Text, nullable=False)  # Descripción del servicio
    tipo_asistente = Column(String(30))         # 'administrativo' | 'tecnico'

    # Fechas y duración
    fecha_inicio = Column(Date, nullable=False)
    duracion_dias = Column(Integer, default=30)  # Por defecto 30 días
    # fecha_fin se calcula: fecha_inicio + duracion_dias

    # Estado
    estado = Column(String(20), default='activo')
    # activo | completado | suspendido

    # Conformidad del Investigador Principal
    conformidad_ip = Column(Boolean, nullable=True)
    fecha_conformidad = Column(DateTime, nullable=True)
    comentario_ip = Column(Text, nullable=True)
    revisado_por_id = Column(Integer, ForeignKey("users.id"), nullable=True)

    # Documentos de sustento subidos por el asistente
    doc_informe_path = Column(String(500))       # Path Nextcloud
    doc_data_bruta_path = Column(String(500))    # Path Nextcloud
    doc_original_path = Column(String(500))      # Documento original
    doc_nombre = Column(String(255))

    # Observaciones
    observaciones = Column(Text)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relaciones
    proyecto = relationship("Proyecto", back_populates="ordenes_servicio")
    asistente = relationship("User", foreign_keys=[asistente_id], back_populates="ordenes_servicio")
    revisado_por = relationship("User", foreign_keys=[revisado_por_id])
