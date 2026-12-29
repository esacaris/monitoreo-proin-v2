"""Manejo seguro de archivos subidos."""
import os
import re
from fastapi import HTTPException, UploadFile

from app.core.config import settings


def nombre_seguro(nombre: str) -> str:
    """Quita rutas y caracteres peligrosos de un nombre enviado por el cliente."""
    base = os.path.basename((nombre or "").replace("\\", "/"))
    base = re.sub(r"[\x00-\x1f\"<>:|?*#%]", "_", base).strip(". ")
    return base[-150:] or "archivo"


async def leer_con_limite(file: UploadFile) -> bytes:
    contenido = await file.read(settings.MAX_FILE_SIZE + 1)
    if len(contenido) > settings.MAX_FILE_SIZE:
        raise HTTPException(413, detail=f"El archivo supera {settings.MAX_FILE_SIZE // 1048576} MB")
    return contenido
