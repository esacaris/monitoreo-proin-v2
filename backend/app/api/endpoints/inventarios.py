"""Endpoints de Inventarios"""
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.core.permissions import GESTORES, ADMINISTRATIVOS, exigir_proyecto
from app.models.user import User
from app.models.inventario import InventarioMaterial, InventarioInsumo
from app.schemas.inventario import (
    InventarioMaterialCreate, InventarioMaterial as MatSchema,
    InventarioInsumoCreate, InventarioInsumo as InsSchema
)

router = APIRouter()

@router.get("/materiales/{proyecto_id}", response_model=List[MatSchema])
def list_materiales(proyecto_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(proyecto_id, current_user, db)
    return db.query(InventarioMaterial).filter(InventarioMaterial.proyecto_id == proyecto_id).all()

@router.post("/materiales", response_model=MatSchema, status_code=201)
def create_material(mat_in: InventarioMaterialCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(mat_in.proyecto_id, current_user, db, roles=ADMINISTRATIVOS)
    mat = InventarioMaterial(**mat_in.dict())
    db.add(mat)
    db.commit()
    db.refresh(mat)
    return mat

@router.get("/insumos/{proyecto_id}", response_model=List[InsSchema])
def list_insumos(proyecto_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(proyecto_id, current_user, db)
    return db.query(InventarioInsumo).filter(InventarioInsumo.proyecto_id == proyecto_id).all()

@router.post("/insumos", response_model=InsSchema, status_code=201)
def create_insumo(ins_in: InventarioInsumoCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    exigir_proyecto(ins_in.proyecto_id, current_user, db, roles=ADMINISTRATIVOS)
    ins = InventarioInsumo(**ins_in.dict())
    db.add(ins)
    db.commit()
    db.refresh(ins)
    return ins
