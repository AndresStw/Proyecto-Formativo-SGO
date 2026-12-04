"""Reglas de negocio del catálogo público de platos (EP-02)."""

from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.horario import ZONA_RESTAURANTE
from app.domain.catalogo import nombre_categoria, slug_categoria
from app.models.catalogos import MenuDiario, MetodoPago, TipoPlato
from app.models.plato import Plato
from app.repositories import catalogo as repo
from app.schemas.catalogo import CategoriaWrite, ProductoWrite


class CatalogoError(Exception):
    """Error base del catálogo."""


class ProductoNoEncontradoError(CatalogoError):
    """El plato solicitado no existe."""


class CategoriaNoEncontradaError(CatalogoError):
    """La categoría solicitada no existe."""


class CategoriaDuplicadaError(CatalogoError):
    """La categoría o su identificador público ya existe."""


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
            categoria = next((
                tipo for tipo in repo.listar_categorias(db)
                if slug_categoria(tipo.nombre_tipo) == texto.casefold()
            ), None)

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
    menu_del_dia: bool = False,
) -> list[Plato]:
    """Lista el menú aplicando los filtros de RF-CAT-02/03/04/05."""
    tipo = _resolver_categoria(db, categoria)
    texto = busqueda.strip() if busqueda else None

    menu = db.get(MenuDiario, datetime.now(ZONA_RESTAURANTE).date()) if menu_del_dia else None
    return repo.listar_productos(
        db,
        nombre_categoria=tipo.nombre_tipo if tipo is not None else None,
        busqueda=texto or None,
        orden=orden,
        solo_disponibles=solo_disponibles or menu_del_dia,
        producto_ids=(menu.productos if menu else []) if menu_del_dia else None,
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


def guardar_producto(
    db: Session, datos: ProductoWrite, producto_id: int | None = None
) -> Plato:
    tipo = _resolver_categoria(db, str(datos.id_categoria))
    plato = obtener_producto(db, producto_id) if producto_id is not None else Plato()
    for campo, valor in datos.model_dump(exclude={"id_categoria"}).items():
        setattr(plato, campo, valor)
    plato.tipo_plato = tipo
    db.add(plato)
    db.commit()
    return plato


def inactivar_producto(db: Session, producto_id: int) -> Plato:
    plato = obtener_producto(db, producto_id)
    plato.disponible = False
    db.commit()
    return plato


def inactivar_productos(db: Session, productos: list[int]) -> list[int]:
    ids = sorted(set(productos))
    platos = list(db.scalars(
        select(Plato).where(Plato.idPlato.in_(ids)).order_by(Plato.idPlato).with_for_update()
    ))
    if len(platos) != len(ids):
        raise ProductoNoEncontradoError("Uno o más platos dejaron de existir. Actualiza el catálogo.")
    for plato in platos:
        plato.disponible = False
    db.commit()
    return ids


def guardar_categoria(
    db: Session, datos: CategoriaWrite, categoria_id: int | None = None
) -> TipoPlato:
    categoria = _resolver_categoria(db, str(categoria_id)) if categoria_id is not None else TipoPlato()
    identificador = slug_categoria(datos.nombre)
    for existente in repo.listar_categorias(db):
        if existente.idTipo_Plato != categoria_id and (
            existente.nombre_tipo.casefold() == datos.nombre.casefold()
            or slug_categoria(existente.nombre_tipo) == identificador
        ):
            raise CategoriaDuplicadaError("Ya existe una categoría con ese nombre.")
    categoria.nombre_tipo = datos.nombre
    db.add(categoria)
    db.commit()
    return categoria


def metodos_pago(db: Session, *, solo_activos: bool) -> list[MetodoPago]:
    consulta = select(MetodoPago).order_by(MetodoPago.idMetodoPago)
    if solo_activos:
        consulta = consulta.where(MetodoPago.activo.is_(True))
    return list(db.scalars(consulta))


def crear_metodo_pago(db: Session, nombre: str) -> MetodoPago:
    if db.scalar(select(MetodoPago.idMetodoPago).where(func.lower(MetodoPago.metodo) == nombre.lower())):
        raise ValueError("Ya existe un método de pago con ese nombre.")
    metodo = MetodoPago(metodo=nombre)
    db.add(metodo)
    db.commit()
    return metodo


def cambiar_estado_metodo_pago(db: Session, metodo_id: int, activo: bool) -> MetodoPago | None:
    metodo = db.get(MetodoPago, metodo_id, with_for_update=True)
    if metodo is not None:
        metodo.activo = activo
        db.commit()
    return metodo


def _guardar_menu(db: Session, menu: MenuDiario, productos: list[int]) -> MenuDiario:
    menu.productos = productos
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ValueError("El menú cambió durante la publicación. Vuelve a cargarlo.") from None
    return menu


def publicar_menu(db: Session, fecha, productos: list[int]) -> MenuDiario:
    seleccion = list(dict.fromkeys(productos))
    elegidos = dict(db.execute(
        select(Plato.idPlato, Plato.disponible)
        .where(Plato.idPlato.in_(seleccion)).order_by(Plato.idPlato).with_for_update()
    ).all())
    if len(elegidos) != len(seleccion):
        raise ProductoNoEncontradoError("Uno de los platos del menú ya no existe.")
    if not all(elegidos.values()):
        raise ValueError("Hay platos inactivos en la selección. Actualiza el catálogo y vuelve a elegir.")

    menu = db.get(MenuDiario, fecha, with_for_update=True)
    if menu is None:
        menu = MenuDiario(fecha=fecha)
        db.add(menu)
    return _guardar_menu(db, menu, seleccion)


def cambiar_plato_menu(db: Session, fecha, producto: int, incluir: bool) -> MenuDiario:
    if incluir:
        plato = db.get(Plato, producto, with_for_update=True)
        if plato is None:
            raise ProductoNoEncontradoError("El plato ya no existe.")
        if not plato.disponible:
            raise ValueError("Este plato está inactivo. Actualiza el catálogo y vuelve a elegir.")

    menu = db.get(MenuDiario, fecha, with_for_update=True)
    if menu is None:
        menu = MenuDiario(fecha=fecha, productos=[])
        db.add(menu)
    seleccion = list(dict.fromkeys(menu.productos))
    if incluir and producto not in seleccion:
        if len(seleccion) >= 500:
            raise ValueError("El menú admite hasta 500 platos.")
        seleccion.append(producto)
    if not incluir and producto in seleccion:
        seleccion.remove(producto)

    return _guardar_menu(db, menu, seleccion)
