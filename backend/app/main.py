"""
Aplicación principal FastAPI
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from app.core.config import settings
from app.db.session import engine
from app.db.base import Base

# Importar routers
from app.api.endpoints import (
    auth, proyectos, hitos, actividades, gastos, inventarios,
    informes, compras, documentos, importacion,
    tareas, nextcloud, pgd, procesamiento, usuarios, ordenes
)

# Crear tablas
Base.metadata.create_all(bind=engine)

# Crear aplicación
app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)

# Configurar CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Crear directorios si no existen
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
os.makedirs(settings.MEDIA_DIR, exist_ok=True)

# Montar archivos estáticos
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")
app.mount("/media", StaticFiles(directory=settings.MEDIA_DIR), name="media")


@app.get("/")
async def root():
    """Endpoint raíz"""
    return {
        "message": "GIMAECC - Plataforma de Gestión de Investigación UNJBG v2.0",
        "version": settings.VERSION,
        "docs": f"{settings.API_V1_STR}/docs"
    }


@app.get("/health")
async def health_check():
    """Health check"""
    return {"status": "healthy"}


# Incluir routers
app.include_router(auth.router, prefix=f"{settings.API_V1_STR}/auth", tags=["Autenticación"])
app.include_router(proyectos.router, prefix=f"{settings.API_V1_STR}/proyectos", tags=["Proyectos"])
app.include_router(hitos.router, prefix=f"{settings.API_V1_STR}/hitos", tags=["Hitos"])
app.include_router(actividades.router, prefix=f"{settings.API_V1_STR}/actividades", tags=["Actividades"])
app.include_router(gastos.router, prefix=f"{settings.API_V1_STR}/gastos", tags=["Gastos y Financiero"])
app.include_router(inventarios.router, prefix=f"{settings.API_V1_STR}/inventarios", tags=["Inventarios"])
app.include_router(informes.router, prefix=f"{settings.API_V1_STR}/informes", tags=["Informes"])
app.include_router(compras.router, prefix=f"{settings.API_V1_STR}/compras", tags=["Compras y Servicios"])
app.include_router(documentos.router, prefix=f"{settings.API_V1_STR}/documentos", tags=["Documentos"])
app.include_router(importacion.router, prefix=f"{settings.API_V1_STR}/importacion", tags=["Importación Excel"])
app.include_router(tareas.router, prefix=f"{settings.API_V1_STR}/tareas", tags=["Tareas Diarias"])
app.include_router(nextcloud.router, prefix=f"{settings.API_V1_STR}/nextcloud", tags=["Nextcloud"])
app.include_router(pgd.router, prefix=f"{settings.API_V1_STR}/pgd", tags=["PGD CONCYTEC"])
app.include_router(procesamiento.router, prefix=f"{settings.API_V1_STR}/procesamiento", tags=["Procesamiento de Datos"])
app.include_router(usuarios.router, prefix=f"{settings.API_V1_STR}/usuarios", tags=["Usuarios"])
app.include_router(ordenes.router, prefix=f"{settings.API_V1_STR}/ordenes", tags=["Órdenes de Servicio"])


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)
