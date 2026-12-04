
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.dependencies import require_admin
from app.infrastructure.database.session import get_db
from app.models.user import User

from app.schemas.inventario import (
    InsumoCreate,
    InsumoUpdate,
    InsumoResponse,
    MovimientoInventarioCreate,
    MovimientoInventarioResponse,
)

from app.services import inventario as servicio


router = APIRouter(
    prefix="/inventario",
    tags=["Inventario"],
    dependencies=[Depends(require_admin)]
)


# REGISTRAR INSUMO
@router.post(
    "/insumos",
    response_model=InsumoResponse,
    status_code=status.HTTP_201_CREATED
)
def crear_insumo(
    data: InsumoCreate,
    db: Session = Depends(get_db),
    administrador: User = Depends(require_admin)
):
    try:
        return servicio.registrar_insumo(
            db,
            administrador,
            data
        )

    except servicio.InsumoDuplicadoError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(error)
        )

    except servicio.InventarioNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al registrar el insumo."
        )


# LISTAR INSUMOS ACTIVOS
@router.get(
    "/insumos",
    response_model=list[InsumoResponse]
)
def listar_insumos(
    incluir_inactivos: bool = False,
    db: Session = Depends(get_db),
    administrador: User = Depends(require_admin),
):
    try:
        return servicio.listar_insumos(db, administrador, incluir_inactivos=incluir_inactivos)

    except servicio.InventarioNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )


# CONSULTAR UN INSUMO
@router.get(
    "/insumos/{insumo_id}",
    response_model=InsumoResponse
)
def obtener_insumo(
    insumo_id: int,
    db: Session = Depends(get_db),
    administrador: User = Depends(require_admin)
):
    try:
        return servicio.obtener_insumo(
            db,
            administrador,
            insumo_id
        )

    except servicio.InsumoNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    except servicio.InventarioNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )


# ACTUALIZAR INSUMO
@router.patch(
    "/insumos/{insumo_id}",
    response_model=InsumoResponse
)
def actualizar_insumo(
    insumo_id: int,
    data: InsumoUpdate,
    db: Session = Depends(get_db),
    administrador: User = Depends(require_admin)
):
    try:
        return servicio.actualizar_insumo(
            db,
            administrador,
            insumo_id,
            data
        )

    except servicio.InsumoNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    except servicio.InsumoDuplicadoError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(error)
        )

    except servicio.InsumoInactivoError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(error)
        )

    except servicio.CantidadInvalidaError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )

    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al actualizar el insumo."
        )


# DESACTIVAR INSUMO
@router.delete(
    "/insumos/{insumo_id}",
    response_model=InsumoResponse
)
def desactivar_insumo(
    insumo_id: int,
    db: Session = Depends(get_db),
    administrador: User = Depends(require_admin)
):
    try:
        return servicio.desactivar_insumo(
            db,
            administrador,
            insumo_id
        )

    except servicio.InsumoNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    except servicio.InsumoInactivoError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(error)
        )

    except servicio.InventarioNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al desactivar el insumo."
        )


# REACTIVAR INSUMO
@router.patch(
    "/insumos/{insumo_id}/activar",
    response_model=InsumoResponse
)
def reactivar_insumo(
    insumo_id: int,
    db: Session = Depends(get_db),
    administrador: User = Depends(require_admin)
):
    try:
        return servicio.reactivar_insumo(
            db,
            administrador,
            insumo_id
        )

    except servicio.InsumoNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    except servicio.InventarioError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(error)
        )

    except servicio.InventarioNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al reactivar el insumo."
        )


# REGISTRAR MOVIMIENTO
@router.post(
    "/movimientos",
    response_model=MovimientoInventarioResponse,
    status_code=status.HTTP_201_CREATED
)
def crear_movimiento(
    data: MovimientoInventarioCreate,
    db: Session = Depends(get_db),
    administrador: User = Depends(require_admin)
):
    try:
        return servicio.registrar_movimiento(
            db,
            administrador,
            data
        )

    except servicio.InsumoNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    except servicio.InsumoInactivoError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(error)
        )

    except servicio.StockInsuficienteError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(error)
        )

    except servicio.CantidadInvalidaError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )

    except servicio.InventarioNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al registrar el movimiento."
        )


# CONSULTAR HISTORIAL DE MOVIMIENTOS
@router.get(
    "/movimientos",
    response_model=list[MovimientoInventarioResponse]
)
def listar_movimientos(
    insumo_id: int | None = None,
    db: Session = Depends(get_db),
    administrador: User = Depends(require_admin)
):
    try:
        return servicio.listar_movimientos(
            db,
            administrador,
            insumo_id
        )

    except servicio.InsumoNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )

    except servicio.InventarioNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )


# CONSULTAR ALERTAS DE STOCK MÍNIMO
@router.get(
    "/alertas",
    response_model=list[InsumoResponse]
)
def listar_alertas_stock(
    db: Session = Depends(get_db),
    administrador: User = Depends(require_admin)
):
    try:
        return servicio.listar_insumos_bajo_stock(
            db,
            administrador
        )

    except servicio.InventarioNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )
