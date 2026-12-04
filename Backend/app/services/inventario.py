
"""
Servicio de inventario (RF-ADM-06).

Reglas de negocio:
- Registrar insumos.
- Consultar existencias.
- Actualizar información de insumos.
- Registrar entradas, salidas y ajustes.
- Evitar que el stock quede negativo.
- Consultar alertas de stock mínimo.
- Trabajar con un único inventario compartido del restaurante.
- Desactivar y reactivar insumos sin eliminarlos.
- Impedir movimientos sobre insumos inactivos.
"""

from decimal import Decimal

from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.models.inventario import (
    Insumo,
    MovimientoInventario
)
from app.models.user import User

from app.repositories import inventario as repo

from app.schemas.inventario import (
    InsumoCreate,
    InsumoUpdate,
    MovimientoInventarioCreate
)


# EXCEPCIONES

class InventarioError(Exception):
    """Error general del inventario."""


class InsumoNoEncontradoError(InventarioError):
    """El insumo solicitado no existe."""


class InventarioNoEncontradoError(InventarioError):
    """El inventario compartido no existe."""


class InsumoDuplicadoError(InventarioError):
    """Ya existe un insumo con ese nombre."""


class InsumoInactivoError(InventarioError):
    """El insumo está inactivo y no puede utilizarse."""


class StockInsuficienteError(InventarioError):
    """No hay existencias suficientes."""


class CantidadInvalidaError(InventarioError):
    """La cantidad indicada no es válida."""


# OBTENER INVENTARIO COMPARTIDO

def obtener_inventario_compartido(db: Session):
    inventario = repo.get_inventario_compartido(db)

    if inventario is None:
        raise InventarioNoEncontradoError(
            "No existe el inventario compartido del restaurante."
        )

    return inventario


# REGISTRAR INSUMO

def registrar_insumo(
    db: Session,
    administrador: User,
    data: InsumoCreate
) -> Insumo:

    inventario = obtener_inventario_compartido(db)

    nombre = data.nombre.strip()

    existente = repo.get_insumo_por_nombre(
        db,
        nombre,
        inventario.idInventario
    )

    if existente:
        raise InsumoDuplicadoError(
            "Ya existe un insumo con ese nombre."
        )

    insumo = Insumo(
        nombre=nombre,
        unidadMedida=data.unidadMedida.strip(),
        stockActual=data.stockActual,
        stockMinimo=data.stockMinimo,
        idInventario=inventario.idInventario
    )

    try:
        repo.crear_insumo(db, insumo)
        db.commit()
        db.refresh(insumo)

    except SQLAlchemyError:
        db.rollback()
        raise

    return insumo


# CONSULTAR INSUMOS

def listar_insumos(
    db: Session,
    administrador: User,
    *,
    incluir_inactivos: bool = False,
) -> list[Insumo]:

    inventario = obtener_inventario_compartido(db)

    return repo.get_insumos(
        db, inventario.idInventario, incluir_inactivos=incluir_inactivos,
    )


def obtener_insumo(
    db: Session,
    administrador: User,
    insumo_id: int
) -> Insumo:

    insumo = repo.get_insumo_por_id(db, insumo_id)

    if insumo is None:
        raise InsumoNoEncontradoError(
            "El insumo solicitado no existe."
        )

    inventario = obtener_inventario_compartido(db)

    if insumo.idInventario != inventario.idInventario:
        raise InsumoNoEncontradoError(
            "El insumo no pertenece al inventario del restaurante."
        )

    return insumo


# ACTUALIZAR INFORMACIÓN

def actualizar_insumo(
    db: Session,
    administrador: User,
    insumo_id: int,
    data: InsumoUpdate
) -> Insumo:

    insumo = obtener_insumo(
        db,
        administrador,
        insumo_id
    )

    if not insumo.activo:
        raise InsumoInactivoError(
            "No se puede actualizar un insumo inactivo. "
            "Primero debe reactivarlo."
        )

    cambios = data.model_dump(exclude_unset=True)

    if "nombre" in cambios:
        if cambios["nombre"] is None:
            raise CantidadInvalidaError(
                "El nombre del insumo no puede ser nulo."
            )

        nuevo_nombre = cambios["nombre"].strip()

        existente = repo.get_insumo_por_nombre(
            db,
            nuevo_nombre,
            insumo.idInventario
        )

        if existente and existente.idInsumo != insumo.idInsumo:
            raise InsumoDuplicadoError(
                "Ya existe otro insumo con ese nombre."
            )

        insumo.nombre = nuevo_nombre

    if "unidadMedida" in cambios:
        if cambios["unidadMedida"] is None:
            raise CantidadInvalidaError(
                "La unidad de medida no puede ser nula."
            )

        insumo.unidadMedida = cambios["unidadMedida"].strip()

    if "stockMinimo" in cambios:
        if cambios["stockMinimo"] is None:
            raise CantidadInvalidaError(
                "El stock mínimo no puede ser nulo."
            )

        insumo.stockMinimo = cambios["stockMinimo"]

    try:
        repo.actualizar_insumo(db, insumo)
        db.commit()
        db.refresh(insumo)

    except SQLAlchemyError:
        db.rollback()
        raise

    return insumo


# REGISTRAR MOVIMIENTOS

def registrar_movimiento(
    db: Session,
    administrador: User,
    data: MovimientoInventarioCreate
) -> MovimientoInventario:

    try:
        insumo = repo.get_insumo_por_id(
            db,
            data.idInsumo,
            bloquear=True
        )

        if insumo is None:
            raise InsumoNoEncontradoError(
                "El insumo solicitado no existe."
            )

        inventario = obtener_inventario_compartido(db)

        if insumo.idInventario != inventario.idInventario:
            raise InsumoNoEncontradoError(
                "El insumo no pertenece al inventario del restaurante."
            )

        if not insumo.activo:
            raise InsumoInactivoError(
                "No se pueden registrar movimientos sobre un insumo inactivo."
            )

        cantidad = Decimal(str(data.cantidad))
        stock_actual = Decimal(str(insumo.stockActual))

        if cantidad < 0 or (cantidad == 0 and data.tipoMovimiento != "Ajuste"):
            raise CantidadInvalidaError(
                "La cantidad debe ser mayor que cero para entradas y salidas."
            )

        if data.tipoMovimiento == "Entrada":
            insumo.stockActual = stock_actual + cantidad

        elif data.tipoMovimiento == "Salida":
            if cantidad > stock_actual:
                raise StockInsuficienteError(
                    "No hay existencias suficientes para realizar esta salida."
                )

            insumo.stockActual = stock_actual - cantidad

        elif data.tipoMovimiento == "Ajuste":
            # En un ajuste, la cantidad representa el nuevo stock total.
            insumo.stockActual = cantidad

        else:
            raise CantidadInvalidaError(
                "El tipo de movimiento no es válido."
            )

        movimiento = MovimientoInventario(
            tipoMovimiento=data.tipoMovimiento,
            cantidad=cantidad,
            observacion=data.observacion,
            idInsumo=insumo.idInsumo,
            idAdministrador=administrador.id
        )

        repo.actualizar_insumo(db, insumo)
        repo.crear_movimiento(db, movimiento)

        db.commit()
        db.refresh(movimiento)
        db.refresh(insumo)

        return movimiento

    except InventarioError:
        db.rollback()
        raise

    except SQLAlchemyError:
        db.rollback()
        raise


# CONSULTAR HISTORIAL

def listar_movimientos(
    db: Session,
    administrador: User,
    insumo_id: int | None = None
) -> list[MovimientoInventario]:

    inventario = obtener_inventario_compartido(db)

    if insumo_id is not None:
        insumo = repo.get_insumo_por_id(db, insumo_id)

        if insumo is None or insumo.idInventario != inventario.idInventario:
            raise InsumoNoEncontradoError(
                "El insumo no pertenece al inventario del restaurante."
            )

        return repo.get_movimientos_por_insumo(
            db,
            insumo_id
        )

    return repo.get_historial_movimientos(
        db,
        inventario.idInventario
    )


# ALERTAS DE STOCK MÍNIMO

def listar_insumos_bajo_stock(
    db: Session,
    administrador: User
) -> list[Insumo]:

    insumos = listar_insumos(db, administrador)

    return [
        insumo
        for insumo in insumos
        if insumo.stockActual <= insumo.stockMinimo
    ]


# DESACTIVAR INSUMO

def desactivar_insumo(
    db: Session,
    administrador: User,
    insumo_id: int
) -> Insumo:

    insumo = obtener_insumo(
        db,
        administrador,
        insumo_id
    )

    if not insumo.activo:
        raise InsumoInactivoError(
            "El insumo ya se encuentra inactivo."
        )

    try:
        insumo.activo = False

        repo.actualizar_insumo(db, insumo)
        db.commit()
        db.refresh(insumo)

    except SQLAlchemyError:
        db.rollback()
        raise

    return insumo


# REACTIVAR INSUMO

def reactivar_insumo(
    db: Session,
    administrador: User,
    insumo_id: int
) -> Insumo:

    insumo = obtener_insumo(
        db,
        administrador,
        insumo_id
    )

    if insumo.activo:
        raise InventarioError(
            "El insumo ya se encuentra activo."
        )

    try:
        insumo.activo = True

        repo.actualizar_insumo(db, insumo)
        db.commit()
        db.refresh(insumo)

    except SQLAlchemyError:
        db.rollback()
        raise

    return insumo
