"""Endpoints de Gastos y Programación Financiera"""
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.models.hito import Hito
from app.core.permissions import GESTORES, ADMINISTRATIVOS, exigir_proyecto
from app.models.user import User
from app.models.gasto import Gasto, ProgramacionFinanciera
from app.schemas.gasto import GastoCreate, Gasto as GastoSchema, ProgramacionFinancieraCreate, ProgramacionFinanciera as ProgFinSchema

router = APIRouter()

@router.get("/proyecto/{proyecto_id}", response_model=List[GastoSchema])
def list_gastos(proyecto_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(proyecto_id, current_user, db)
    return db.query(Gasto).filter(Gasto.proyecto_id == proyecto_id).all()

@router.post("/", response_model=GastoSchema, status_code=201)
def create_gasto(gasto_in: GastoCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(gasto_in.proyecto_id, current_user, db, roles=ADMINISTRATIVOS)
    if gasto_in.hito_id:
        hito = db.get(Hito, gasto_in.hito_id)
        if not hito or hito.proyecto_id != gasto_in.proyecto_id:
            raise HTTPException(400, detail="El hito no pertenece a este proyecto")
    gasto = Gasto(**gasto_in.dict())
    db.add(gasto)
    db.commit()
    db.refresh(gasto)
    return gasto

@router.get("/programacion/{proyecto_id}", response_model=List[ProgFinSchema])
def list_programacion(proyecto_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(proyecto_id, current_user, db)
    return db.query(ProgramacionFinanciera).filter(ProgramacionFinanciera.proyecto_id == proyecto_id).all()

@router.post("/programacion", response_model=ProgFinSchema, status_code=201)
def create_programacion(prog_in: ProgramacionFinancieraCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(prog_in.proyecto_id, current_user, db, roles=GESTORES)
    prog = ProgramacionFinanciera(**prog_in.dict())
    db.add(prog)
    db.commit()
    db.refresh(prog)
    return prog
