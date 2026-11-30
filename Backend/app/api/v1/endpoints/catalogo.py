"""Rutas públicas del catálogo y menú (EP-02)."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Query, status
from sqlalchemy.orm import Session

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
