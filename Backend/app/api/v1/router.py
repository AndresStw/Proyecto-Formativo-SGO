from fastapi import APIRouter

from app.api.v1.endpoints import administracion, caja, catalogo, eventos, inventario, reservas
from app.api.v1.auth import router as auth_router
from app.api.v1.endpoints.pedido import router as pedidos_router
from app.api.v1.endpoints import mesa

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(pedidos_router)
api_router.include_router(eventos.router)

# Catálogo y menú - EP-02
api_router.include_router(catalogo.productos_router)
api_router.include_router(catalogo.categorias_router)
api_router.include_router(catalogo.pagos_router)

# En las siguientes fases registraremos aquí los routers de:
# auth, clientes, empleados, procedimientos, citas, tratamientos, etc.

# Reservas - ENDPOINT 
api_router.include_router(reservas.router)

# Mesa - ENDPOINT/ ROUTER
api_router.include_router(mesa.router)

api_router.include_router(inventario.router)
api_router.include_router(administracion.router)
api_router.include_router(caja.router)
