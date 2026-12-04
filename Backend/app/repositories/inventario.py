
"""
Acceso a datos del inventario (RF-ADM-06).

Este repositorio se encarga de consultar y guardar
insumos y movimientos de inventario.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.inventario import (
    Insumo,
    Inventario,
    MovimientoInventario
)

# Consultas del inventario - (compartido)

def get_inventario_compartido(db: Session):
    return db.scalar(
        select(Inventario)
        .order_by(Inventario.idInventario)
        .limit(1)
    )

def get_inventario_por_id(
    db: Session,
    inventario_id: int
) -> Inventario | None:
    return db.get(Inventario, inventario_id)

# Consultas de los insumos

def get_insumo_por_id(
    db: Session,
    insumo_id: int,
    bloquear: bool = False
) -> Insumo | None:
    consulta = select(Insumo).where(
        Insumo.idInsumo == insumo_id
    )

    if bloquear:
        consulta = consulta.with_for_update()

    return db.scalar(consulta)


def get_insumo_por_nombre(
    db: Session,
    nombre: str,
    inventario_id: int
) -> Insumo | None:
    return db.scalar(
        select(Insumo).where(
            Insumo.nombre == nombre,
            Insumo.idInventario == inventario_id
        )
    )

# Esta funcion permite que get_insumos() devuelva únicamente los activos, 
# pero que get_insumo_por_id() también pueda encontrar los inactivos. Esto es importante para 
# consultar su estado y permitir reactivarlos posteriormente.

def get_insumos(
    db: Session,
    inventario_id: int,
    *,
    incluir_inactivos: bool = False,
) -> list[Insumo]:
    consulta = select(Insumo).where(Insumo.idInventario == inventario_id)
    if not incluir_inactivos:
        consulta = consulta.where(Insumo.activo.is_(True))
    return list(db.scalars(consulta.order_by(Insumo.nombre)))


def crear_insumo(
    db: Session,
    insumo: Insumo
) -> Insumo:
    db.add(insumo)
    db.flush()
    return insumo


# Update Insumos

def actualizar_insumo(
    db: Session,
    insumo: Insumo
) -> Insumo:
    db.add(insumo)
    db.flush()
    return insumo


# Control de movimientos de INVENTARIO

def crear_movimiento(
    db: Session,
    movimiento: MovimientoInventario
) -> MovimientoInventario:
    db.add(movimiento)
    db.flush() ## Se utuiliza para que controle la transaccion complete
    # para que se guarde el registro y la actualizacion del stock
    return movimiento


def get_movimientos_por_insumo(
    db: Session,
    insumo_id: int
) -> list[MovimientoInventario]:
    return list(
        db.scalars(
            select(MovimientoInventario)
            .where(
                MovimientoInventario.idInsumo == insumo_id
            )
            .order_by(MovimientoInventario.fecha.desc())
        ).all()
    )


def get_historial_movimientos(
    db: Session,
    inventario_id: int
) -> list[MovimientoInventario]:
    return list(
        db.scalars(
            select(MovimientoInventario)
            .join(Insumo)
            .where(Insumo.idInventario == inventario_id)
            .order_by(MovimientoInventario.fecha.desc())
        ).all()
    )
