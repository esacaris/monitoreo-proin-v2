from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class ConjuntoDatosCreate(BaseModel):
    proyecto_id: int
    tipo_coar: Optional[str] = None
    tipo_coar_url: Optional[str] = None
    descripcion: Optional[str] = None
    formato: Optional[str] = None
    software: Optional[str] = None
    volumen_estimado: Optional[str] = None
    tecnica_caracterizacion: Optional[str] = None
    ubicacion_nextcloud: Optional[str] = None
    doi: Optional[str] = None
    licencia: str = "CC BY 4.0"


class ConjuntoDatos(ConjuntoDatosCreate):
    id: int
    pgd_id: int
    created_at: datetime

    class Config:
        from_attributes = True


class PGDCreate(BaseModel):
    proyecto_id: int
    version: str = "1.0"
    descripcion_datos: Optional[str] = None
    formatos_software: Optional[str] = None
    reutilizacion_datos: Optional[str] = None
    metodologia_recoleccion: Optional[str] = None
    estructura_nomenclatura: Optional[str] = None
    control_versiones: Optional[str] = None
    aseguramiento_calidad: Optional[str] = None
    documentacion_asociada: Optional[str] = None
    consideraciones_eticas: Optional[str] = None
    propiedad_intelectual: str = "CC BY 4.0"
    almacenamiento_proteccion: Optional[str] = None
    riesgos_seguridad: Optional[str] = None
    seleccion_preservacion: Optional[str] = None
    restricciones_compartir: Optional[str] = None
    tiempo_uso_exclusivo: Optional[str] = None
    responsables_datos: Optional[str] = None
    responsable_implementacion: Optional[str] = None
    recursos_necesarios: Optional[str] = None
    estado: str = "borrador"


class PGDUpdate(PGDCreate):
    proyecto_id: Optional[int] = None


class PGD(PGDCreate):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    conjuntos_datos: List[ConjuntoDatos] = []

    class Config:
        from_attributes = True
