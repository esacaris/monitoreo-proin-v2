"""
Cliente Nextcloud WebDAV - GIMAECC
"""
from webdav3.client import Client
from webdav3.exceptions import WebDavException
from typing import List, Dict, Optional
import io
import logging

from app.core.config import settings

logger = logging.getLogger(__name__)


def get_client(username: str, password: str) -> Client:
    """Crear cliente WebDAV para un usuario Nextcloud específico."""
    options = {
        "webdav_hostname": f"{settings.NEXTCLOUD_URL}{settings.NEXTCLOUD_WEBDAV_BASE}/{username}/",
        "webdav_login": username,
        "webdav_password": password,
        "webdav_timeout": 30,
    }
    return Client(options)


def get_admin_client() -> Client:
    """Cliente con credenciales de administrador GIMAECC."""
    return get_client(settings.NEXTCLOUD_ADMIN_USER, settings.NEXTCLOUD_ADMIN_PASS)


def list_files(path: str, username: str, password: str) -> List[Dict]:
    """Listar archivos y carpetas en una ruta de Nextcloud."""
    client = get_client(username, password)
    try:
        items = client.list(path, get_info=True)
        result = []
        for item in items:
            if item.get("path") and item["path"] != path:
                result.append({
                    "name": item.get("name", ""),
                    "path": item.get("path", ""),
                    "isdir": item.get("isdir", False),
                    "size": item.get("size", 0),
                    "modified": item.get("modified", ""),
                    "content_type": item.get("content_type", ""),
                })
        return result
    except WebDavException as e:
        logger.error(f"Error listando Nextcloud {path}: {e}")
        return []


def upload_file(remote_path: str, file_content: bytes, username: str, password: str) -> bool:
    """Subir archivo a Nextcloud vía WebDAV."""
    client = get_client(username, password)
    try:
        client.upload_to(file_content, remote_path)
        return True
    except WebDavException as e:
        logger.error(f"Error subiendo a Nextcloud {remote_path}: {e}")
        return False


def download_file(remote_path: str, username: str, password: str) -> Optional[bytes]:
    """Descargar archivo desde Nextcloud."""
    client = get_client(username, password)
    try:
        buf = io.BytesIO()
        client.download_from(buf, remote_path)
        return buf.getvalue()
    except WebDavException as e:
        logger.error(f"Error descargando desde Nextcloud {remote_path}: {e}")
        return None


def create_directory(remote_path: str, username: str, password: str) -> bool:
    """Crear directorio en Nextcloud."""
    client = get_client(username, password)
    try:
        if not client.check(remote_path):
            client.mkdir(remote_path)
        return True
    except WebDavException as e:
        logger.error(f"Error creando directorio Nextcloud {remote_path}: {e}")
        return False


def delete_file(remote_path: str, username: str, password: str) -> bool:
    """Eliminar archivo o directorio en Nextcloud."""
    client = get_client(username, password)
    try:
        client.clean(remote_path)
        return True
    except WebDavException as e:
        logger.error(f"Error eliminando en Nextcloud {remote_path}: {e}")
        return False


def file_exists(remote_path: str, username: str, password: str) -> bool:
    """Verificar si existe un archivo en Nextcloud."""
    client = get_client(username, password)
    try:
        return client.check(remote_path)
    except WebDavException:
        return False


# Estructura de carpetas GIMAECC por proyecto
ESTRUCTURA_PROYECTO = {
    "Administrativo/2026": [
        "Oficios_Recibidos",
        "Oficios_Emitidos",
        "Cartas",
        "Avance_Financiero",
        "CEPLAN",
        "Otros",
    ],
    "Avance_Tecnico/Tecnico_1": [
        "Informes", "Data_Bruta/XRD", "Data_Bruta/Raman", "Data_Bruta/EIS",
        "Data_Bruta/TEM", "Data_Bruta/UV-Vis", "Data_Bruta/PL",
        "Data_Analizada", "Fotos", "Publicaciones", "Protocolos", "Otros",
    ],
    "Avance_Tecnico/Tecnico_2": [
        "Informes", "Data_Bruta/XRD", "Data_Bruta/Raman", "Data_Bruta/EIS",
        "Data_Bruta/TEM", "Data_Bruta/UV-Vis", "Data_Bruta/PL",
        "Data_Analizada", "Fotos", "Publicaciones", "Protocolos", "Otros",
    ],
    "Avance_Tecnico/Tecnico_3": [
        "Informes", "Data_Bruta/XRD", "Data_Bruta/Raman", "Data_Bruta/EIS",
        "Data_Bruta/TEM", "Data_Bruta/UV-Vis", "Data_Bruta/PL",
        "Data_Analizada", "Fotos", "Publicaciones", "Protocolos", "Otros",
    ],
    "Avance_Tecnico/Tecnico_4": [
        "Informes", "Data_Bruta/XRD", "Data_Bruta/Raman", "Data_Bruta/EIS",
        "Data_Bruta/TEM", "Data_Bruta/UV-Vis", "Data_Bruta/PL",
        "Data_Analizada", "Fotos", "Publicaciones", "Protocolos", "Otros",
    ],
}


def get_upload_path_for_tarea(proyecto_carpeta: str, tipo: str, nombre_archivo: str) -> str:
    """Construir ruta Nextcloud para evidencia de tarea."""
    return f"{proyecto_carpeta}/Administrativo/2026/Otros/{nombre_archivo}"


def get_upload_path_for_datos(proyecto_carpeta: str, tecnica: str, carpeta_tecnica: str, nombre_archivo: str) -> str:
    """Construir ruta Nextcloud para datos de caracterización."""
    tecnica_map = {
        "xrd": "XRD",
        "raman": "Raman",
        "eis": "EIS",
        "tem": "TEM",
        "uvvis": "UV-Vis",
        "pl": "PL",
    }
    subcarpeta = tecnica_map.get(tecnica.lower(), tecnica.upper())
    return f"{proyecto_carpeta}/Avance_Tecnico/{carpeta_tecnica}/Data_Bruta/{subcarpeta}/{nombre_archivo}"


def get_upload_path_analizada(proyecto_carpeta: str, carpeta_tecnica: str, nombre_archivo: str) -> str:
    """Construir ruta Nextcloud para datos analizados."""
    return f"{proyecto_carpeta}/Avance_Tecnico/{carpeta_tecnica}/Data_Analizada/{nombre_archivo}"
