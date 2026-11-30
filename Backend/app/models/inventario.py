
from datetime import datetime

from sqlalchemy import (
    Integer,
    String,
    ForeignKey,
    Numeric,
    DateTime,
    Boolean
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.infrastructure.database.base import Base


class Inventario(Base):
    __tablename__ = "inventarios"

    idInventario: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        comment="Identificador del inventario"
    )

    idAdministrador: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        comment="Administrador responsable del inventario"
    )

    insumos: Mapped[list["Insumo"]] = relationship(
        "Insumo",
        back_populates="inventario"
    )


class Insumo(Base):
    __tablename__ = "insumos"

    idInsumo: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        comment="Identificador del insumo"
    )

    nombre: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        comment="Nombre del insumo"
    )

    unidadMedida: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        comment="Unidad de medida del insumo"
    )

    stockActual: Mapped[float] = mapped_column(
        Numeric(10, 2),
        nullable=False,
        default=0,
        comment="Cantidad actual del insumo"
    )

    stockMinimo: Mapped[float] = mapped_column(
        Numeric(10, 2),
        nullable=False,
        default=0,
        comment="Cantidad mínima permitida"
    )

    idInventario: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("inventarios.idInventario"),
        nullable=False,
        comment="Inventario al que pertenece el insumo"
    )

    inventario: Mapped["Inventario"] = relationship(
        "Inventario",
        back_populates="insumos"
    )

    detallesReceta: Mapped[list["DetalleReceta"]] = relationship(
        "DetalleReceta",
        back_populates="insumo"
    )

    movimientos: Mapped[list["MovimientoInventario"]] = relationship(
        "MovimientoInventario",
        back_populates="insumo"
    )

    activo: Mapped[bool] = mapped_column(
    Boolean,
    nullable=False,
    default=True,
    server_default="1",
    comment="Indica si el insumo está activo"
)


class Receta(Base):
    __tablename__ = "recetas"

    idReceta: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        comment="Identificador de la receta"
    )

    descripcion: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
        comment="Descripción de la receta"
    )

    idPlato: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("plato.idPlato"),
        unique=True,
        nullable=False,
        comment="Plato al que pertenece la receta"
    )

    detalles: Mapped[list["DetalleReceta"]] = relationship(
        "DetalleReceta",
        back_populates="receta",
        cascade="all, delete-orphan"
    )


class DetalleReceta(Base):
    __tablename__ = "detallerecetas"

    idDetalleReceta: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        comment="Identificador del detalle de receta"
    )

    cantidad: Mapped[float] = mapped_column(
        Numeric(10, 2),
        nullable=False,
        comment="Cantidad de insumo necesaria para la receta"
    )

    idReceta: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("recetas.idReceta"),
        nullable=False,
        comment="Receta a la que pertenece el detalle"
    )

    idInsumo: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("insumos.idInsumo"),
        nullable=False,
        comment="Insumo utilizado en el detalle de receta"
    )

    receta: Mapped["Receta"] = relationship(
        "Receta",
        back_populates="detalles"
    )

    insumo: Mapped["Insumo"] = relationship(
        "Insumo",
        back_populates="detallesReceta"
    )


class MovimientoInventario(Base):
    __tablename__ = "movimientos_inventario"

    idMovimiento: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        comment="Identificador del movimiento"
    )

    tipoMovimiento: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        comment="Tipo de movimiento: Entrada, Salida o Ajuste"
    )

    cantidad: Mapped[float] = mapped_column(
        Numeric(10, 2),
        nullable=False,
        comment="Cantidad del movimiento"
    )

    fecha: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        default=datetime.now,
        comment="Fecha en que se registra el movimiento"
    )

    observacion: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
        comment="Descripción del movimiento"
    )

    idInsumo: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("insumos.idInsumo"),
        nullable=False,
        comment="Insumo relacionado con el movimiento"
    )

    idAdministrador: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        comment="Administrador que registra el movimiento"
    )

    insumo: Mapped["Insumo"] = relationship(
        "Insumo",
        back_populates="movimientos"
    )
