"""Endpoints de Actividades"""
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.models.hito import Hito
from app.core.permissions import GESTORES, ADMINISTRATIVOS, exigir_proyecto, exigir_rol
from app.models.user import User
from app.models.actividad import Actividad, ActividadMes
from app.schemas.actividad import ActividadCreate, ActividadUpdate, Actividad as ActividadSchema

router = APIRouter()

@router.get("/proyecto/{proyecto_id}", response_model=List[ActividadSchema])
def list_actividades(proyecto_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(proyecto_id, current_user, db)
    return db.query(Actividad).filter(Actividad.proyecto_id == proyecto_id).all()

@router.post("/", response_model=ActividadSchema, status_code=201)
def create_actividad(act_in: ActividadCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(act_in.proyecto_id, current_user, db, roles=GESTORES)
    if act_in.hito_id:
        hito = db.get(Hito, act_in.hito_id)
        if not hito or hito.proyecto_id != act_in.proyecto_id:
            raise HTTPException(400, detail="El hito no pertenece a este proyecto")
    act = Actividad(**act_in.dict(exclude={"meses"}))
    db.add(act)
    db.flush()
    for mes_data in act_in.meses:
        db.add(ActividadMes(actividad_id=act.id, **mes_data.dict()))
    db.commit()
    db.refresh(act)
    return act

@router.put("/{actividad_id}", response_model=ActividadSchema)
def update_actividad(actividad_id: int, act_in: ActividadUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    act = db.query(Actividad).filter(Actividad.id == actividad_id).first()
    if not act:
        raise HTTPException(404, detail="No encontrado")
    exigir_proyecto(act.proyecto_id, current_user, db)
    if set(act_in.dict(exclude_unset=True)) - {"estado"}:
        exigir_rol(current_user, GESTORES, "Solo el IP o Monitor pueden modificar la actividad")
    for k, v in act_in.dict(exclude_unset=True).items():
        setattr(act, k, v)
    db.commit()
    db.refresh(act)
    return act

@router.delete("/{actividad_id}", status_code=204)
def delete_actividad(actividad_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    act = db.query(Actividad).filter(Actividad.id == actividad_id).first()
    if not act:
        raise HTTPException(404)
    exigir_proyecto(act.proyecto_id, current_user, db, roles=GESTORES)
    db.delete(act)
    db.commit()
