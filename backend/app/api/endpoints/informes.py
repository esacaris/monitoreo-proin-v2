"""Endpoints de Informes"""
from datetime import date
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.permissions import GESTORES, exigir_proyecto, obtener_o_404
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.models.hito import Hito
from app.models.informe import InformeHito, AvanceTrimestralTecnico
from app.models.user import User
from app.schemas.informe import (
    InformeHitoCreate, InformeHitoUpdate, InformeHito as InfHitoSchema,
    AvanceTrimestralTecnicoCreate, AvanceTrimestralTecnico as AvanceSchema
)

router = APIRouter()


@router.get("/hito/{hito_id}", response_model=List[InfHitoSchema])
def list_informes_hito(hito_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    hito = obtener_o_404(db, Hito, hito_id, "Hito")
    exigir_proyecto(hito.proyecto_id, current_user, db)
    return db.query(InformeHito).filter(InformeHito.hito_id == hito_id).order_by(InformeHito.id.desc()).all()


@router.post("/hito", response_model=InfHitoSchema, status_code=201)
def create_informe_hito(inf_in: InformeHitoCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    hito = obtener_o_404(db, Hito, inf_in.hito_id, "Hito")
    exigir_proyecto(hito.proyecto_id, current_user, db)
    data = inf_in.dict()
    data["fecha_envio"] = data["fecha_envio"] or date.today()
    inf = InformeHito(**data, autor_id=current_user.id, estado="en_revision")
    db.add(inf)
    db.commit()
    db.refresh(inf)
    return inf


@router.put("/hito/{informe_id}", response_model=InfHitoSchema)
def update_informe_hito(informe_id: int, data: InformeHitoUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    """El IP/Monitor dictamina; el autor corrige y reenvía un informe observado."""
    inf = obtener_o_404(db, InformeHito, informe_id, "Informe")
    hito = db.get(Hito, inf.hito_id)
    exigir_proyecto(hito.proyecto_id, current_user, db)
    cambios = data.dict(exclude_unset=True)
    if current_user.role not in GESTORES:
        if {"estado", "observaciones_supervision"} & set(cambios):
            raise HTTPException(403, detail="Solo el IP o Monitor pueden dictaminar un informe")
        if inf.autor_id != current_user.id:
            raise HTTPException(403, detail="Solo el autor puede corregir su informe")
        if inf.estado == "aprobado":
            raise HTTPException(400, detail="Un informe aprobado ya no se modifica")
        cambios["estado"] = "en_revision"
        cambios["fecha_envio"] = date.today()
    for k, v in cambios.items():
        setattr(inf, k, v)
    db.commit()
    db.refresh(inf)
    return inf


@router.get("/trimestral/{proyecto_id}", response_model=List[AvanceSchema])
def list_avances_trimestrales(proyecto_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(proyecto_id, current_user, db)
    return db.query(AvanceTrimestralTecnico).filter(
        AvanceTrimestralTecnico.proyecto_id == proyecto_id
    ).order_by(AvanceTrimestralTecnico.trimestre.desc(), AvanceTrimestralTecnico.id.desc()).all()


@router.post("/trimestral", response_model=AvanceSchema, status_code=201)
def create_avance_trimestral(av_in: AvanceTrimestralTecnicoCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(av_in.proyecto_id, current_user, db)
    if av_in.hito_id:
        hito = db.get(Hito, av_in.hito_id)
        if not hito or hito.proyecto_id != av_in.proyecto_id:
            raise HTTPException(400, detail="El hito no pertenece a este proyecto")
    data = av_in.dict()
    if data.get("meta_trimestre") and data.get("valor_alcanzado") is not None and not data.get("porcentaje_avance"):
        data["porcentaje_avance"] = min(100, round(data["valor_alcanzado"] * 100 / data["meta_trimestre"]))
    av = AvanceTrimestralTecnico(**data)
    db.add(av)
    db.commit()
    db.refresh(av)
    return av
