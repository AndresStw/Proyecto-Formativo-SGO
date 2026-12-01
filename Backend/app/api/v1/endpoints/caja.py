"""RF-PED-06 y RF-PED-10. Reporte operativo y cierre de caja."""

from datetime import date, datetime
from decimal import Decimal

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.dependencies import require_cajero
from app.core.horario import ZONA_RESTAURANTE
from app.infrastructure.database.session import get_db
from app.models.user import User
from app.services.caja import cerrar_caja, reporte_caja

router = APIRouter(prefix="/caja", tags=["Caja"], dependencies=[Depends(require_cajero)])


class VentasDelDia(BaseModel):
    cantidad: int
    total: Decimal


class CajaResponse(BaseModel):
    fecha: date
    cerrada_en: datetime | None
    cerrada_por: int | None
    ventas: VentasDelDia


@router.get("/reporte", response_model=CajaResponse)
def reporte(db: Session = Depends(get_db)):
    return reporte_caja(db, datetime.now(ZONA_RESTAURANTE).date())


@router.post("/cierre", response_model=CajaResponse)
def cerrar(cajero: User = Depends(require_cajero), db: Session = Depends(get_db)):
    return cerrar_caja(db, cajero.id)
