"""Rutas públicas del catálogo y menú (EP-02)."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies import require_admin
from app.infrastructure.database.session import get_db
from app.schemas import catalogo as schemas
from app.services import catalogo as catalogo_service


productos_router = APIRouter(prefix="/productos", tags=["Catálogo"])
categorias_router = APIRouter(prefix="/categorias", tags=["Catálogo"])


@productos_router.get("", response_model=list[schemas.ProductoResponse])
def listar_productos(
    categoria: str | None = Query(default=None, max_length=45),
    busqueda: str | None = Query(default=None, min_length=1, max_length=45),
    orden: Literal["asc", "desc"] | None = Query(default=None),
    solo_disponibles: bool = Query(default=False),
    menu_del_dia: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    """Lista el menú con filtros de categoría, búsqueda y precio."""
    try:
        productos = catalogo_service.listar_productos(
            db,
            categoria=categoria,
            busqueda=busqueda,
            orden=orden,
            solo_disponibles=solo_disponibles,
            menu_del_dia=menu_del_dia,
        )
    except catalogo_service.CategoriaNoEncontradaError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        )

    return [
        schemas.ProductoResponse.desde_modelo(plato)
        for plato in productos
    ]


@productos_router.get(
    "/{producto_id}",
    response_model=schemas.ProductoResponse,
)
def consultar_producto(
    producto_id: int = Path(gt=0),
    db: Session = Depends(get_db),
):
    """Devuelve un plato por su id, incluso si está deshabilitado."""
    try:
        producto = catalogo_service.obtener_producto(db, producto_id)
    except catalogo_service.ProductoNoEncontradoError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        )

    return schemas.ProductoResponse.desde_modelo(producto)


@categorias_router.get("", response_model=list[schemas.CategoriaResponse])
def listar_categorias(db: Session = Depends(get_db)):
    """Lista las categorías disponibles para el filtro del menú."""
    categorias = catalogo_service.listar_categorias(db)

    return [
        schemas.CategoriaResponse.desde_modelo(tipo)
        for tipo in categorias
    ]


def _error_catalogo(error: catalogo_service.CatalogoError) -> HTTPException:
    code = 409 if isinstance(error, catalogo_service.CategoriaDuplicadaError) else 404
    return HTTPException(status_code=code, detail=str(error))


@productos_router.post(
    "", response_model=schemas.ProductoResponse, status_code=201,
    dependencies=[Depends(require_admin)],
)
def crear_producto(datos: schemas.ProductoWrite, db: Session = Depends(get_db)):
    try:
        return schemas.ProductoResponse.desde_modelo(catalogo_service.guardar_producto(db, datos))
    except catalogo_service.CatalogoError as error:
        raise _error_catalogo(error) from error


@productos_router.put(
    "/{producto_id}", response_model=schemas.ProductoResponse,
    dependencies=[Depends(require_admin)],
)
def editar_producto(datos: schemas.ProductoWrite, producto_id: int = Path(gt=0), db: Session = Depends(get_db)):
    try:
        return schemas.ProductoResponse.desde_modelo(catalogo_service.guardar_producto(db, datos, producto_id))
    except catalogo_service.CatalogoError as error:
        raise _error_catalogo(error) from error


@productos_router.patch("/inactivar", dependencies=[Depends(require_admin)])
def inactivar_productos(datos: schemas.ProductosInactivar, db: Session = Depends(get_db)):
    try:
        return {"inactivados": catalogo_service.inactivar_productos(db, datos.productos)}
    except catalogo_service.CatalogoError as error:
        raise _error_catalogo(error) from error


@productos_router.delete(
    "/{producto_id}", response_model=schemas.ProductoResponse,
    dependencies=[Depends(require_admin)],
)
def inactivar_producto(producto_id: int = Path(gt=0), db: Session = Depends(get_db)):
    try:
        return schemas.ProductoResponse.desde_modelo(catalogo_service.inactivar_producto(db, producto_id))
    except catalogo_service.CatalogoError as error:
        raise _error_catalogo(error) from error


@categorias_router.post(
    "", response_model=schemas.CategoriaResponse, status_code=201,
    dependencies=[Depends(require_admin)],
)
def crear_categoria(datos: schemas.CategoriaWrite, db: Session = Depends(get_db)):
    try:
        return schemas.CategoriaResponse.desde_modelo(catalogo_service.guardar_categoria(db, datos))
    except catalogo_service.CatalogoError as error:
        raise _error_catalogo(error) from error


@categorias_router.put(
    "/{categoria_id}", response_model=schemas.CategoriaResponse,
    dependencies=[Depends(require_admin)],
)
def editar_categoria(datos: schemas.CategoriaWrite, categoria_id: int = Path(gt=0), db: Session = Depends(get_db)):
    try:
        return schemas.CategoriaResponse.desde_modelo(catalogo_service.guardar_categoria(db, datos, categoria_id))
    except catalogo_service.CatalogoError as error:
        raise _error_catalogo(error) from error


pagos_router = APIRouter(prefix="/metodos-pago", tags=["Catálogo"])


@pagos_router.get("", response_model=list[schemas.MetodoPagoResponse])
def listar_metodos_pago(db: Session = Depends(get_db)):
    return [
        schemas.MetodoPagoResponse.desde_modelo(metodo)
        for metodo in catalogo_service.metodos_pago(db, solo_activos=True)
    ]
