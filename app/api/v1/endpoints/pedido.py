"""
Rutas de pedidos (EP-03).
POST  /pedidos/local           -> pedido presencial creado por un MESERO
POST  /pedidos/domicilio       -> pedido en línea creado por un CLIENTE
GET   /pedidos                 -> historial de pedidos
PATCH /pedidos/{id}/status     -> cambiar el estado de un pedido
"""

from fastapi import APIRouter, Depends, HTTPException, Path, status
from sqlalchemy.orm import Session

from app.api.dependencies import (
    get_current_user,
    require_cliente,
    require_mesero,
)
from app.infrastructure.database.session import get_db
from app.models.user import User
from app.schemas import pedidos as schemas
from app.services import pedidos as pedido_service


router = APIRouter(prefix="/pedidos", tags=["Pedidos"])


# Qué código HTTP devuelve cada error de negocio.
_STATUS_POR_ERROR = {
    pedido_service.PedidoNoEncontradoError: status.HTTP_404_NOT_FOUND,
    pedido_service.PlatoNoEncontradoError: status.HTTP_404_NOT_FOUND,
    pedido_service.MesaNoEncontradaError: status.HTTP_404_NOT_FOUND,
    pedido_service.PlatoNoDisponibleError: status.HTTP_409_CONFLICT,
    pedido_service.MesaNoDisponibleError: status.HTTP_409_CONFLICT,
    pedido_service.TransicionInvalidaError: status.HTTP_409_CONFLICT,
    pedido_service.PermisoDenegadoError: status.HTTP_403_FORBIDDEN,
    pedido_service.CatalogoNoConfiguradoError: status.HTTP_503_SERVICE_UNAVAILABLE,
}


from app.api.dependencies import (
    get_current_user,
    require_cliente,
    require_mesero,
    require_cajero,
)



def _a_http(error: pedido_service.PedidoError) -> HTTPException:
    """Convierte un error de negocio en una respuesta HTTP con su mensaje."""
    return HTTPException(
        status_code=_STATUS_POR_ERROR.get(
            type(error), status.HTTP_400_BAD_REQUEST
        ),
        detail=str(error),
    )


# ---------- Pedido presencial: POST /pedidos/local ----------

@router.post(
    "/local",
    response_model=schemas.PedidoResponse,
    status_code=status.HTTP_201_CREATED,
)
def crear_pedido_local(
    data: schemas.PedidoLocalCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_mesero),
):
    """Registra un pedido presencial creado por el mesero autenticado."""

    try:
        pedido = pedido_service.crear_pedido_local(db, current_user, data)
    except pedido_service.PedidoError as error:
        raise _a_http(error)

    return schemas.PedidoResponse.desde_modelo(pedido)


# ---------- Pedido en línea: POST /pedidos/domicilio ----------

@router.post(
    "/domicilio",
    response_model=schemas.PedidoResponse,
    status_code=status.HTTP_201_CREATED,
)
def crear_pedido_domicilio(
    data: schemas.PedidoDomicilioCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_cliente),
):
    """Registra un pedido a domicilio creado por el cliente autenticado."""

    try:
        pedido = pedido_service.crear_pedido_domicilio(
            db, current_user, data
        )
    except pedido_service.PedidoError as error:
        raise _a_http(error)

    return schemas.PedidoResponse.desde_modelo(pedido)

# --- RF-CAR-08: GET /pedidos -----

@router.get("", response_model=list[schemas.PedidoResponse])
def historial_pedidos(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Historial de pedidos del usuario autenticado."""

    pedidos = pedido_service.listar_pedidos_usuario(db, current_user)

    return [schemas.PedidoResponse.desde_modelo(pedido) for pedido in pedidos]

#----- Cambio de estado: PATCH /pedidos/{id}/status ----------

@router.patch("/{pedido_id}/status", response_model=schemas.PedidoResponse)
def actualizar_estado_pedido(
    data: schemas.PedidoStatusUpdate,
    pedido_id: int = Path(gt=0),                         # id en la URL, mayor que 0
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Cambia el estado de un pedido.

    - ADMIN, SUPER_ADMIN y COCINERO: cualquier transición válida.
    - CLIENTE: solo puede cancelar sus propios pedidos Pendientes.
    """

    try:
        pedido = pedido_service.cambiar_estado(
            db, current_user, pedido_id, data.estado
        )
    except pedido_service.PedidoError as error:
        raise _a_http(error)

    return schemas.PedidoResponse.desde_modelo(pedido)

# ? RF-PED-01: GET /pedidos/pendientes 

@router.get(
    "/pendientes",
    response_model=list[schemas.PedidoResponse],
)
def pedidos_pendientes(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lista los pedidos pendientes para cocina y administradores."""

    try:
        pedidos = pedido_service.listar_pedidos_pendientes(
            db, current_user
        )
    except pedido_service.PedidoError as error:
        raise _a_http(error)

    return [
        schemas.PedidoResponse.desde_modelo(pedido)
        for pedido in pedidos
    ]


# RF-PED-03: GET /pedidos/listos

# RF-PED-03: Consultar pedidos listos

@router.get(
    "/listos",
    response_model=list[schemas.PedidoResponse],
    summary="Consultar pedidos listos",
    description="""
    Requisito funcional: RF-PED-03.

    Roles autorizados: MESERO y CAJERO.

    Descripción:
    Permite consultar los pedidos que se encuentran en estado Listo.

    Permisos:
    - MESERO: consulta únicamente sus pedidos listos.
    - CAJERO: consulta todos los pedidos listos.

    Autenticación: JWT obligatoria.
    """,
    response_description="Lista de pedidos que se encuentran listos."
)



def pedidos_listos(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ...
def pedidos_listos(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lista los pedidos listos para notificar al mesero o cajero."""

    try:
        pedidos = pedido_service.listar_pedidos_listos(
            db, current_user
        )
    except pedido_service.PedidoError as error:
        raise _a_http(error)

    return [
        schemas.PedidoResponse.desde_modelo(pedido)
        for pedido in pedidos
    ]

# RF-PED-05: Registrar el pago de un pedido

@router.post(
    "/{pedido_id}/pagar",
    response_model=schemas.PedidoResponse,
    status_code=status.HTTP_200_OK,
    summary="Registrar el pago de un pedido",
    description="""
    Requisito funcional: RF-PED-05.

    Roles autorizados: CAJERO.

    Descripción:
    Permite al cajero registrar el pago de un pedido que se encuentre
    en estado Listo.

    Funcionamiento:
    - Recibe el identificador del pedido y el método de pago.
    - Calcula automáticamente el total a partir de los detalles del pedido.
    - Registra la venta con la fecha, el cajero autenticado y el método elegido.
    - Actualiza el estado del pedido a Pagado.
    - Impide registrar más de una venta para el mismo pedido.

    Métodos de pago permitidos:
    - Efectivo.
    - Nequi.
    - Daviplata.

    Permisos:
    - CAJERO: puede registrar pagos.
    - Los demás roles reciben una respuesta 403 Forbidden.

    Validaciones:
    - El pedido debe existir.
    - El pedido debe estar en estado Listo.
    - El pedido no debe tener una venta registrada.

    Autenticación: JWT obligatoria.
    """,
    response_description="Pedido actualizado con estado Pagado y su información de pago.",
    responses={
        403: {"description": "El usuario no tiene permisos para registrar pagos."},
        404: {"description": "El pedido no existe."},
        409: {"description": "El pedido no está listo o ya fue cobrado."},
        503: {"description": "El catálogo de métodos de pago o estados no está configurado."},
    },
)

def registrar_pago_pedido(
    data: schemas.PedidoPagoCreate,
    pedido_id: int = Path(
        gt=0,
        description="Identificador del pedido que se va a cobrar.",
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_cajero),
):
    """Registra el pago y cambia el estado del pedido a Pagado."""

    try:
        pedido = pedido_service.registrar_pago(
            db,
            current_user,
            pedido_id,
            data,
        )
    except pedido_service.PedidoError as error:
        raise _a_http(error)

    return schemas.PedidoResponse.desde_modelo(pedido)