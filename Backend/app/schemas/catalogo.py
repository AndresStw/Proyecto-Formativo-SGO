"""Esquemas del catálogo público de platos (EP-02)."""

from pydantic import BaseModel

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
