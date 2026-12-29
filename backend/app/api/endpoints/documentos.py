"""Endpoints de Documentos"""
import os
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.permissions import GESTORES, exigir_proyecto, exigir_rol, obtener_o_404
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.models.documento import Documento, TipoDocumento
from app.models.user import User
from app.schemas.documento import Documento as DocSchema
from app.utils.archivos import leer_con_limite, nombre_seguro

router = APIRouter()


@router.get("/proyecto/{proyecto_id}", response_model=List[DocSchema])
def list_documentos(proyecto_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(proyecto_id, current_user, db)
    return db.query(Documento).filter(Documento.proyecto_id == proyecto_id).order_by(Documento.id.desc()).all()


@router.post("/upload", response_model=DocSchema, status_code=201)
async def upload_documento(
    proyecto_id: int,
    tipo: TipoDocumento,
    titulo: str,
    file: UploadFile = File(...),
    descripcion: Optional[str] = None,
    numero_documento: Optional[str] = None,
    autor: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    exigir_proyecto(proyecto_id, current_user, db)
    contenido = await leer_con_limite(file)
    original = nombre_seguro(file.filename)
    carpeta = os.path.join(settings.UPLOAD_DIR, str(proyecto_id))
    os.makedirs(carpeta, exist_ok=True)
    ruta = os.path.join(carpeta, f"{uuid.uuid4().hex}_{original}")
    with open(ruta, "wb") as destino:
        destino.write(contenido)

    doc = Documento(
        proyecto_id=proyecto_id, tipo=tipo, titulo=titulo, descripcion=descripcion,
        numero_documento=numero_documento, autor=autor or current_user.full_name,
        archivo_url=ruta, archivo_nombre=original, archivo_tamano=len(contenido),
        archivo_tipo=file.content_type,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


@router.get("/download/{documento_id}")
def download_documento(documento_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    doc = obtener_o_404(db, Documento, documento_id, "Documento")
    exigir_proyecto(doc.proyecto_id, current_user, db)
    if not os.path.isfile(doc.archivo_url):
        raise HTTPException(404, detail="El archivo ya no existe en el servidor")
    return FileResponse(doc.archivo_url, filename=doc.archivo_nombre, media_type="application/octet-stream")


@router.delete("/{documento_id}", status_code=204)
def delete_documento(documento_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    doc = obtener_o_404(db, Documento, documento_id, "Documento")
    exigir_proyecto(doc.proyecto_id, current_user, db)
    exigir_rol(current_user, GESTORES, "Solo el IP o Monitor pueden eliminar documentos")
    if os.path.exists(doc.archivo_url):
        os.remove(doc.archivo_url)
    db.delete(doc)
    db.commit()
