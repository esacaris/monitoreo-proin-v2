"""Trámites que el área usuaria envía a los Monitores (DIGIN) desde la plataforma."""
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Boolean
from sqlalchemy.orm import relationship, backref
from sqlalchemy.sql import func

from app.db.session import Base


class Tramite(Base):
    __tablename__ = "tramites"

    id = Column(Integer, primary_key=True, index=True)
    proyecto_id = Column(Integer, ForeignKey("proyectos.id"), nullable=False, index=True)
    creado_por_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    tipo = Column(String, nullable=False)  # servicio | bien
    asunto = Column(String, nullable=False)
    estado = Column(String, nullable=False, default="enviado")  # enviado, observado, en_tramite, rechazado
    solicitud_compra_id = Column(Integer, ForeignKey("solicitudes_compra.id"), nullable=True)
    aviso_monitor = Column(Boolean, nullable=False, default=True)   # novedad sin leer por DIGIN
    aviso_usuario = Column(Boolean, nullable=False, default=False)  # novedad sin leer por quien envió
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    proyecto = relationship("Proyecto", backref=backref("tramites", cascade="all, delete-orphan"))
    creado_por = relationship("User")
    compra = relationship("SolicitudCompra", backref=backref("tramites"))
    eventos = relationship("TramiteEvento", cascade="all, delete-orphan", order_by="TramiteEvento.id")


class TramiteEvento(Base):
    """Historial: cada envío, observación, respuesta o decisión."""
    __tablename__ = "tramite_eventos"

    id = Column(Integer, primary_key=True, index=True)
    tramite_id = Column(Integer, ForeignKey("tramites.id"), nullable=False, index=True)
    autor_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    accion = Column(String, nullable=False)
    mensaje = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    autor = relationship("User")
    adjuntos = relationship("TramiteAdjunto", cascade="all, delete-orphan")


class TramiteAdjunto(Base):
    __tablename__ = "tramite_adjuntos"

    id = Column(Integer, primary_key=True, index=True)
    evento_id = Column(Integer, ForeignKey("tramite_eventos.id"), nullable=False, index=True)
    nombre = Column(String, nullable=False)
    ruta = Column(String, nullable=False)
    tamano = Column(Integer, nullable=False)
