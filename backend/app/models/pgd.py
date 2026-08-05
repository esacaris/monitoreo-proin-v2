"""
Modelos PGD - Plan de Gestión de Datos (CONCYTEC)
"""
from sqlalchemy import Column, Integer, String, Text, DateTime, Enum, ForeignKey
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.db.session import Base
import enum


class EstadoPGD(str, enum.Enum):
    borrador = "borrador"
    enviado = "enviado"
    aprobado = "aprobado"


class PlanGestionDatos(Base):
    __tablename__ = "planes_gestion_datos"

    id = Column(Integer, primary_key=True, index=True)
    proyecto_id = Column(Integer, ForeignKey("proyectos.id"), unique=True, nullable=False)
    version = Column(String, default="1.0")

    # Sección 2: Creación y recopilación de datos
    descripcion_datos = Column(Text)
    formatos_software = Column(Text)
    reutilizacion_datos = Column(Text)

    # Sección 3: Organización
    metodologia_recoleccion = Column(Text)
    estructura_nomenclatura = Column(Text)
    control_versiones = Column(Text)
    aseguramiento_calidad = Column(Text)

    # Sección 4: Documentación
    documentacion_asociada = Column(Text)

    # Sección 5: Aspectos éticos y legales
    consideraciones_eticas = Column(Text)
    propiedad_intelectual = Column(Text, default="CC BY 4.0")

    # Sección 6: Almacenamiento
    almacenamiento_proteccion = Column(Text, default="Nextcloud GIMAECC - 192.168.111.95:9999")

    # Sección 7: Riesgos
    riesgos_seguridad = Column(Text)

    # Sección 8: Preservación
    seleccion_preservacion = Column(Text)

    # Sección 9: Restricciones
    restricciones_compartir = Column(Text)
    tiempo_uso_exclusivo = Column(Text)

    # Sección 10: Responsabilidades
    responsables_datos = Column(Text)
    responsable_implementacion = Column(Text)
    recursos_necesarios = Column(Text)

    estado = Column(Enum(EstadoPGD), default=EstadoPGD.borrador)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    proyecto = relationship("Proyecto", back_populates="pgd")
    conjuntos_datos = relationship("ConjuntoDatos", back_populates="pgd", cascade="all, delete-orphan")


class ConjuntoDatos(Base):
    """Registro de cada conjunto de datos generado (Tabla 1 CONCYTEC)"""
    __tablename__ = "conjuntos_datos"

    id = Column(Integer, primary_key=True, index=True)
    proyecto_id = Column(Integer, ForeignKey("proyectos.id"), nullable=False)
    pgd_id = Column(Integer, ForeignKey("planes_gestion_datos.id"), nullable=False)

    tipo_coar = Column(String)
    tipo_coar_url = Column(String)
    descripcion = Column(Text)
    formato = Column(String)
    software = Column(String)
    volumen_estimado = Column(String)
    tecnica_caracterizacion = Column(String)
    ubicacion_nextcloud = Column(String)
    doi = Column(String)
    licencia = Column(String, default="CC BY 4.0")

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    pgd = relationship("PlanGestionDatos", back_populates="conjuntos_datos")
