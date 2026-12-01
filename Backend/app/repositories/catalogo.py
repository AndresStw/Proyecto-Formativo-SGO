"""Acceso a datos del catálogo de platos (EP-02)."""

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, contains_eager

from app.models.catalogos import TipoPlato
from app.models.plato import Plato


def _consulta_productos():
    """Trae el plato junto con su categoría en una sola consulta."""
    return (
        select(Plato)
        .join(Plato.tipo_plato)
        .options(contains_eager(Plato.tipo_plato))
    )


def listar_productos(
    db: Session,
    *,
    nombre_categoria: str | None = None,
    busqueda: str | None = None,
    orden: str | None = None,
    solo_disponibles: bool = False,
    producto_ids: list[int] | None = None,
) -> list[Plato]:
    """Lista platos aplicando categoría, búsqueda, orden y disponibilidad."""
    consulta = _consulta_productos()

    if producto_ids is not None:
        consulta = consulta.where(Plato.idPlato.in_(producto_ids))

    if nombre_categoria:
        consulta = consulta.where(
            func.lower(TipoPlato.nombre_tipo)
            == nombre_categoria.strip().lower()
        )

    if busqueda:
        patron = f"%{busqueda.strip().lower()}%"
        consulta = consulta.where(
            or_(
                func.lower(Plato.nombre).like(patron),
                func.lower(func.coalesce(Plato.descripcion, "")).like(
                    patron
                ),
            )
        )

    if solo_disponibles:
        consulta = consulta.where(Plato.disponible.is_(True))

    if orden == "asc":
        consulta = consulta.order_by(Plato.precio.asc(), Plato.idPlato.asc())
    elif orden == "desc":
        consulta = consulta.order_by(
            Plato.precio.desc(), Plato.idPlato.asc()
        )
    else:
        consulta = consulta.order_by(Plato.idPlato.asc())

    return list(db.scalars(consulta).all())


def get_producto_por_id(db: Session, producto_id: int) -> Plato | None:
    """Busca un plato por su id, con su categoría cargada."""
    return db.scalar(
        _consulta_productos().where(Plato.idPlato == producto_id)
    )


def get_categoria_por_id(
    db: Session, categoria_id: int
) -> TipoPlato | None:
    """Busca una categoría por su id."""
    return db.scalar(
        select(TipoPlato).where(TipoPlato.idTipo_Plato == categoria_id)
    )


def get_categoria_por_nombre(
    db: Session, nombre: str
) -> TipoPlato | None:
    """Busca una categoría por su nombre sin distinguir mayúsculas."""
    return db.scalar(
        select(TipoPlato).where(
            func.lower(TipoPlato.nombre_tipo) == nombre.strip().lower()
        )
    )


def listar_categorias(db: Session) -> list[TipoPlato]:
    """Lista las categorías en el orden en que se crearon."""
    return list(
        db.scalars(
            select(TipoPlato).order_by(TipoPlato.idTipo_Plato.asc())
        ).all()
    )
