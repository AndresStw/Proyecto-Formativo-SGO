
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field, ConfigDict, field_validator


# INSUMOS
class InsumoBase(BaseModel):
    nombre: str = Field(
        min_length=2,
        max_length=100,
        description="Nombre del insumo"
    )

    unidadMedida: str = Field(
        min_length=1,
        max_length=50,
        description="Unidad de medida: kg, litros, unidades, etc."
    )


class InsumoCreate(InsumoBase):
    stockActual: Decimal = Field(
        default=Decimal("0"),
        ge=0,
        description="Cantidad inicial disponible"
    )

    stockMinimo: Decimal = Field(
        default=Decimal("0"),
        ge=0,
        description="Cantidad mínima permitida"
    )


class InsumoUpdate(BaseModel):
    nombre: str | None = Field(
        default=None,
        min_length=2,
        max_length=100
    )

    unidadMedida: str | None = Field(
        default=None,
        min_length=1,
        max_length=50
    )

    stockMinimo: Decimal | None = Field(
        default=None,
        ge=0
    )


class InsumoResponse(InsumoBase):
    model_config = ConfigDict(from_attributes=True)

    idInsumo: int
    stockActual: Decimal
    stockMinimo: Decimal
    idInventario: int
    activo: bool

# Movimientos lo que va a solicitar en el SWAGGER

class MovimientoInventarioCreate(BaseModel):
    idInsumo: int = Field(
        gt=0,
        description="Identificador del insumo"
    )

    tipoMovimiento: str = Field(
        description="Entrada, Salida o Ajuste"
    )

    cantidad: Decimal = Field(
        gt=0,
        description="Cantidad del movimiento"
    )

    observacion: str | None = Field(
        default=None,
        max_length=255
    )

    @field_validator("tipoMovimiento")
    @classmethod
    def validar_tipo_movimiento(cls, valor: str) -> str:
        tipos_validos = {"Entrada", "Salida", "Ajuste"}

        if valor not in tipos_validos:
            raise ValueError(
                "El tipo debe ser Entrada, Salida o Ajuste."
            )

        return valor


class MovimientoInventarioResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    idMovimiento: int
    tipoMovimiento: str
    cantidad: Decimal
    fecha: datetime
    observacion: str | None
    idInsumo: int
    idAdministrador: int
