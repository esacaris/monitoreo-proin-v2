"""
Endpoints de Proyectos
"""
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.core.security import get_current_active_user, get_current_monitor
from app.core.permissions import GESTORES, exigir_proyecto, ids_de_proyectos
from app.db.session import get_db
from app.utils.archivos import nombre_seguro
from app.models.user import User
from app.models.proyecto import Proyecto, EquipoProyecto
from app.schemas.proyecto import (
    ProyectoCreate,
    ProyectoUpdate,
    Proyecto as ProyectoSchema,
    ProyectoList
)

router = APIRouter()


@router.get("/", response_model=List[ProyectoList])
def list_proyectos(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Listar proyectos (Monitor ve todos, el resto solo los suyos)"""
    q = db.query(Proyecto)
    ids = ids_de_proyectos(current_user, db)
    if ids is not None:
        q = q.filter(Proyecto.id.in_(ids))
    return q.order_by(Proyecto.codigo).offset(skip).limit(limit).all()


@router.get("/search/")
def search_proyectos(
    q: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Buscar proyectos por código o título"""
    query = db.query(Proyecto).filter(or_(Proyecto.codigo.ilike(f"%{q}%"), Proyecto.titulo.ilike(f"%{q}%")))
    ids = ids_de_proyectos(current_user, db)
    if ids is not None:
        query = query.filter(Proyecto.id.in_(ids))
    return query.limit(10).all()


@router.get("/{proyecto_id}", response_model=ProyectoSchema)
def get_proyecto(
    proyecto_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    exigir_proyecto(proyecto_id, current_user, db)
    return db.get(Proyecto, proyecto_id)


@router.post("/", response_model=ProyectoSchema, status_code=status.HTTP_201_CREATED)
def create_proyecto(
    proyecto_in: ProyectoCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_monitor)
):
    """Crear nuevo proyecto (solo Monitor)"""
    # Verificar que no exista un proyecto con el mismo código
    existing = db.query(Proyecto).filter(Proyecto.codigo == proyecto_in.codigo).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya existe un proyecto con este código"
        )

    # Crear proyecto
    proyecto = Proyecto(
        codigo=proyecto_in.codigo,
        titulo=proyecto_in.titulo,
        linea_investigacion=proyecto_in.linea_investigacion,
        facultad=proyecto_in.facultad,
        laboratorio=proyecto_in.laboratorio,
        objetivo_general=proyecto_in.objetivo_general,
        justificacion=proyecto_in.justificacion,
        fecha_inicio=proyecto_in.fecha_inicio,
        fecha_fin=proyecto_in.fecha_fin,
        estado=proyecto_in.estado,
        nextcloud_carpeta=nombre_seguro(proyecto_in.codigo),
    )
    db.add(proyecto)
    db.flush()  # Para obtener el ID del proyecto

    # Agregar equipo
    for miembro_data in proyecto_in.equipo:
        miembro = EquipoProyecto(
            proyecto_id=proyecto.id,
            usuario_id=miembro_data.usuario_id,
            nombre=miembro_data.nombre,
            rol=miembro_data.rol,
            dedicacion_horas=miembro_data.dedicacion_horas,
            dedicacion_porcentaje=miembro_data.dedicacion_porcentaje
        )
        db.add(miembro)

    db.commit()
    db.refresh(proyecto)

    return proyecto


@router.put("/{proyecto_id}", response_model=ProyectoSchema)
def update_proyecto(
    proyecto_id: int,
    proyecto_in: ProyectoUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Actualizar proyecto"""
    proyecto = db.query(Proyecto).filter(Proyecto.id == proyecto_id).first()
    if not proyecto:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Proyecto no encontrado"
        )

    exigir_proyecto(proyecto_id, current_user, db, roles=GESTORES)

    # Actualizar campos
    update_data = proyecto_in.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(proyecto, field, value)

    db.commit()
    db.refresh(proyecto)

    return proyecto


@router.delete("/{proyecto_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_proyecto(
    proyecto_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_monitor)  # Solo monitores pueden eliminar
):
    """Eliminar proyecto (solo Monitor)"""
    proyecto = db.query(Proyecto).filter(Proyecto.id == proyecto_id).first()
    if not proyecto:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Proyecto no encontrado"
        )

    db.delete(proyecto)
    db.commit()

    return None


@router.get("/{proyecto_id}/resumen")
def get_proyecto_resumen(
    proyecto_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Conteos del proyecto para su ficha"""
    exigir_proyecto(proyecto_id, current_user, db)
    proyecto = db.get(Proyecto, proyecto_id)
    return {
        "total_hitos": len(proyecto.hitos),
        "total_actividades": len(proyecto.actividades),
        "total_gastos": len(proyecto.gastos),
        "total_compras": len(proyecto.solicitudes_compra),
        "total_documentos": len(proyecto.documentos),
    }
