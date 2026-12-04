"""Rutas de métricas, reportes y auditoría de accesos."""

from datetime import date, datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import require_admin
from app.infrastructure.database.session import get_db
from app.models.catalogos import MenuDiario
from app.domain.enums.user_role import UserRole
from app.models.user import User
from app.models.user_session import UserSession
from app.schemas import catalogo as schemas
from app.schemas.inventario import InsumoResponse
from app.core.horario import ZONA_RESTAURANTE
from app.services import catalogo as servicios_catalogo
from app.services.administracion import consultar_reportes, consultar_tablero

router = APIRouter(prefix="/admin", tags=["Administración"], dependencies=[Depends(require_admin)])


class ResumenVentas(BaseModel):
    cantidad: int
    total: Decimal


class ReporteVentas(BaseModel):
    fecha: date
    dia: ResumenVentas
    mes: ResumenVentas


class Tablero(BaseModel):
    fecha: date
    ventas: ResumenVentas
    pedidos_activos: int
    reservas_del_dia: int
    alertas_stock: list[InsumoResponse] | None


class Acceso(BaseModel):
    id: int
    usuario_id: int
    correo: str
    fecha: datetime


@router.get("/dashboard", response_model=Tablero)
def dashboard(db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    return consultar_tablero(db, admin)


@router.get("/reportes/ventas", response_model=ReporteVentas)
def reportes_ventas(fecha: date | None = None, db: Session = Depends(get_db)):
    return consultar_reportes(db, fecha or datetime.now(ZONA_RESTAURANTE).date())


@router.get("/auditoria/accesos", response_model=list[Acceso])
def auditoria_accesos(
    limite: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    consultas = db.execute(
        select(UserSession.id, User.id, User.email, UserSession.created_at)
        .join(User, User.id == UserSession.user_id)
        .where(User.role != UserRole.CLIENTE)
        .order_by(UserSession.created_at.desc(), UserSession.id.desc())
        .offset(offset)
        .limit(limite)
    ).all()
    return [
        Acceso(id=id, usuario_id=usuario_id, correo=correo, fecha=fecha.replace(tzinfo=timezone.utc))
        for id, usuario_id, correo, fecha in consultas
    ]


@router.get("/metodos-pago", response_model=list[schemas.MetodoPagoResponse])
def metodos_pago(db: Session = Depends(get_db)):
    return [
        schemas.MetodoPagoResponse.desde_modelo(metodo)
        for metodo in servicios_catalogo.metodos_pago(db, solo_activos=False)
    ]


@router.post("/metodos-pago", response_model=schemas.MetodoPagoResponse, status_code=201)
def crear_metodo_pago(datos: schemas.MetodoPagoWrite, db: Session = Depends(get_db)):
    try:
        return schemas.MetodoPagoResponse.desde_modelo(servicios_catalogo.crear_metodo_pago(db, datos.nombre))
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.patch("/metodos-pago/{metodo_id}", response_model=schemas.MetodoPagoResponse)
def editar_metodo_pago(metodo_id: int, datos: schemas.MetodoPagoEstado, db: Session = Depends(get_db)):
    metodo = servicios_catalogo.cambiar_estado_metodo_pago(db, metodo_id, datos.activo)
    if metodo is None:
        raise HTTPException(status_code=404, detail="No existe el método de pago.")
    return schemas.MetodoPagoResponse.desde_modelo(metodo)


@router.get("/menu-diario/{fecha}", response_model=schemas.MenuDiarioResponse)
def consultar_menu(fecha: date, db: Session = Depends(get_db)):
    menu = db.get(MenuDiario, fecha)
    return {"fecha": fecha, "productos": menu.productos if menu else []}


@router.put("/menu-diario/{fecha}", response_model=schemas.MenuDiarioResponse)
def publicar_menu(fecha: date, datos: schemas.MenuDiarioWrite, db: Session = Depends(get_db)):
    try:
        menu = servicios_catalogo.publicar_menu(db, fecha, datos.productos)
    except servicios_catalogo.ProductoNoEncontradoError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    return {"fecha": menu.fecha, "productos": menu.productos}


@router.patch("/menu-diario/{fecha}", response_model=schemas.MenuDiarioResponse)
def cambiar_plato_menu(fecha: date, datos: schemas.MenuDiarioPlatoUpdate, db: Session = Depends(get_db)):
    try:
        menu = servicios_catalogo.cambiar_plato_menu(db, fecha, datos.producto, datos.incluir)
    except servicios_catalogo.ProductoNoEncontradoError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    return {"fecha": menu.fecha, "productos": menu.productos}
