"""Esquemas del catálogo público de platos (EP-02)."""

from datetime import date
from decimal import Decimal

from pydantic import PositiveInt, BaseModel, ConfigDict, Field

from app.domain.catalogo import slug_categoria


class ProductoResponse(BaseModel):
    """Plato con los datos que consume el menú digital."""

    id: int
    nombre: str
    descripcion: str | None
    precio: float
    disponible: bool
    imagen: str | None
    calorias: int | None
    rating: float | None
    tiempo: str | None
    id_categoria: int
    nombre_categoria: str
    categoria: str

    @classmethod
    def desde_modelo(cls, plato) -> "ProductoResponse":
        tipo = plato.tipo_plato
        nombre_categoria = tipo.nombre_tipo if tipo is not None else ""

        return cls(
            id=plato.idPlato,
            nombre=plato.nombre,
            descripcion=plato.descripcion,
            precio=float(plato.precio),
            disponible=(
                bool(plato.disponible)
                if plato.disponible is not None
                else True
            ),
            imagen=plato.imagen,
            calorias=(
                int(plato.calorias) if plato.calorias is not None else None
            ),
            rating=(
                float(plato.rating) if plato.rating is not None else None
            ),
            tiempo=plato.tiempo,
            id_categoria=(
                tipo.idTipo_Plato
                if tipo is not None
                else plato.Tipo_Plato_idTipo_Plato
            ),
            nombre_categoria=nombre_categoria,
            categoria=slug_categoria(nombre_categoria),
        )


class CategoriaResponse(BaseModel):
    """Categoría del menú tal como la consume el frontend."""

    id: int
    nombre: str
    categoria: str

    @classmethod
    def desde_modelo(cls, tipo) -> "CategoriaResponse":
        return cls(
            id=tipo.idTipo_Plato,
            nombre=tipo.nombre_tipo,
            categoria=slug_categoria(tipo.nombre_tipo),
        )


class ProductoWrite(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    nombre: str = Field(min_length=1, max_length=45)
    descripcion: str | None = Field(default=None, max_length=4000)
    precio: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    disponible: bool = True
    imagen: str | None = Field(default=None, max_length=255)
    calorias: int | None = Field(default=None, ge=0)
    tiempo: str | None = Field(default=None, max_length=20)
    id_categoria: int = Field(gt=0)


class CategoriaWrite(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    nombre: str = Field(min_length=1, max_length=45)


class MetodoPagoWrite(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    nombre: str = Field(min_length=1, max_length=45)


class MetodoPagoEstado(BaseModel):
    activo: bool


class MetodoPagoResponse(MetodoPagoWrite, MetodoPagoEstado):
    id: int

    @classmethod
    def desde_modelo(cls, metodo):
        return cls(id=metodo.idMetodoPago, nombre=metodo.metodo, activo=metodo.activo)


class ProductosInactivar(BaseModel):
    productos: list[PositiveInt] = Field(min_length=1)


class MenuDiarioWrite(BaseModel):
    productos: list[PositiveInt] = Field(max_length=500)


class MenuDiarioPlatoUpdate(BaseModel):
    producto: PositiveInt
    incluir: bool


class MenuDiarioResponse(BaseModel):
    fecha: date
    productos: list[int]
