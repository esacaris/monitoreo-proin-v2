"""
Configuración de la aplicación - GIMAECC UNJBG
"""
import logging
import secrets
from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    PROJECT_NAME: str = "GIMAECC - Plataforma de Gestión de Investigación UNJBG"
    VERSION: str = "2.0.0"
    API_V1_STR: str = "/api/v1"

    DATABASE_URL: str = "postgresql://postgres:postgres123@db:5432/gimaecc_proyectos"

    SECRET_KEY: str = ""
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480  # 8 horas

    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:8080",
        "http://gimaecc.unjbg.edu.pe:8080",
        "http://gimaecc.unjbg.edu.pe",
    ]

    MAX_FILE_SIZE: int = 52428800  # 50MB
    UPLOAD_DIR: str = "uploads"
    MEDIA_DIR: str = "media"

    ENVIRONMENT: str = "development"

    # Nextcloud WebDAV
    NEXTCLOUD_URL: str = "http://192.168.111.95:9999"
    NEXTCLOUD_ADMIN_USER: str = "admin_gimaecc"
    NEXTCLOUD_ADMIN_PASS: str = ""
    NEXTCLOUD_WEBDAV_BASE: str = "/remote.php/dav/files"

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()

# Una clave pública o corta permitiría falsificar sesiones: se genera una temporal.
if len(settings.SECRET_KEY) < 32 or "cambiar" in settings.SECRET_KEY.lower():
    logging.getLogger(__name__).warning(
        "SECRET_KEY no configurada o insegura: se usa una temporal (las sesiones se cierran al reiniciar)."
    )
    settings.SECRET_KEY = secrets.token_urlsafe(48)
