"""Reglas de negocio del catálogo público de platos (EP-02)."""

from sqlalchemy.orm import Session

from app.domain.catalogo import nombre_categoria
from app.models.catalogos import TipoPlato
from app.models.plato import Plato
from app.repositories import catalogo as repo


class CatalogoError(Exception):
    """Error base del catálogo."""


class ProductoNoEncontradoError(CatalogoError):
    """El plato solicitado no existe."""


class CategoriaNoEncontradaError(CatalogoError):
    """La categoría solicitada no existe."""


def _resolver_categoria(
    db: Session, valor: str | None
) -> TipoPlato | None:
    """Acepta id, nombre o slug de categoría."""
    if valor is None:
        return None

    texto = valor.strip()

    if not texto:
        return None

    if texto.isdigit():
        categoria = repo.get_categoria_por_id(db, int(texto))
    else:
        categoria = repo.get_categoria_por_nombre(
            db, nombre_categoria(texto)
        )

    if categoria is None:
        raise CategoriaNoEncontradaError(
            f"La categoría '{texto}' no existe."
        )

    return categoria


def listar_productos(
    db: Session,
    *,
    categoria: str | None = None,
    busqueda: str | None = None,
    orden: str | None = None,
    solo_disponibles: bool = False,
) -> list[Plato]:
    """Lista el menú aplicando los filtros de RF-CAT-02/03/04/05."""
    tipo = _resolver_categoria(db, categoria)
    texto = busqueda.strip() if busqueda else None

    return repo.listar_productos(
        db,
        nombre_categoria=tipo.nombre_tipo if tipo is not None else None,
        busqueda=texto or None,
        orden=orden,
        solo_disponibles=solo_disponibles,
    )


def obtener_producto(db: Session, producto_id: int) -> Plato:
    """Devuelve un plato o lanza error si no existe."""
    plato = repo.get_producto_por_id(db, producto_id)

    if plato is None:
        raise ProductoNoEncontradoError("El producto no existe.")

    return plato


def listar_categorias(db: Session) -> list[TipoPlato]:
    """Devuelve las categorías disponibles para filtrar el menú."""
    return repo.listar_categorias(db)
