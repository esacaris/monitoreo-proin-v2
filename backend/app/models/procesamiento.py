"""
Modelo de Procesamiento de Datos de Caracterización
"""
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, JSON
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.db.session import Base


class ProcesamientoDatos(Base):
    __tablename__ = "procesamientos_datos"

    id = Column(Integer, primary_key=True, index=True)
    proyecto_id = Column(Integer, ForeignKey("proyectos.id"), nullable=False)
    usuario_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    tecnica = Column(String, nullable=False)  # uvvis, xrd, eis, cv, lsv, tafel, sem_tem, raman, ftir
    archivo_entrada = Column(String)           # Ruta en Nextcloud (archivo bruto)
    archivo_salida = Column(String)            # Ruta resultado en Nextcloud
    parametros = Column(JSON)                  # Parámetros del procesamiento
    resultado_resumen = Column(JSON)           # Resultados clave (bandgap, cristalito, etc.)
    estado = Column(String, default="completado")

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    proyecto = relationship("Proyecto", back_populates="procesamientos")
    usuario = relationship("User", back_populates="procesamientos")
