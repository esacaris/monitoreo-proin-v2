"""
Base de datos - Importar todos los modelos aquí para que Alembic los detecte
"""
from app.db.session import Base

# Importar todos los modelos
from app.models.user import User
from app.models.proyecto import Proyecto, EquipoProyecto
from app.models.hito import Hito, IndicadorHito
from app.models.actividad import Actividad, ActividadMes
from app.models.gasto import Gasto, ProgramacionFinanciera
from app.models.inventario import InventarioMaterial, InventarioInsumo
from app.models.informe import InformeHito, AvanceTrimestralTecnico
from app.models.compra import (
    SolicitudCompra,
    SeguimientoCompra,
    OficinaAprobacion,
    EstadoCompra
)
from app.models.documento import Documento
from app.models.riesgo import RiesgoHito
from app.models.daily_task import TareaDiaria
from app.models.pgd import PlanGestionDatos, ConjuntoDatos
from app.models.procesamiento import ProcesamientoDatos
from app.models.orden_servicio import OrdenServicio
from app.models.tramite import Tramite, TramiteEvento, TramiteAdjunto
