
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.infrastructure.database.session import get_db
from app.schemas.reservas import (
    ReservaCreate,
    ReservaResponse,
    ReservaEstadoUpdate
)
from app.services.reservas import (
    crear_reserva,
    obtener_historial_reservas,
    obtener_historial_por_cliente,
    actualizar_estado_reserva
)
from app.api.dependencies import (
    get_current_user,
    require_staff
)
from app.models.user import User
from app.domain.enums.user_role import UserRole

router = APIRouter(
    prefix="/reservas",
    tags=["Reservas"]
)


# Consultar historial general: solo personal autorizado
@router.get(
    "/historial/",
    response_model=list[ReservaResponse],
    summary="Consultar historial general de reservas",
    description="""
    Requisito funcional:
    Consulta el historial general de las reservas registradas en el restaurante.

    Roles autorizados:
    - Personal autorizado: puede consultar todas las reservas registradas. 
    Mesero, Cocinero, Administrador, Cajero

    Autenticación y permisos:
    - Requiere autenticación mediante token JWT.
    - El acceso está restringido al personal autorizado mediante require_staff.

    Respuesta:
    Retorna una lista con la información de las reservas registradas.
    """,
    response_description="Lista de todas las reservas registradas."
)
def consultar_historial(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff)
):
    return obtener_historial_reservas(db)


# Consultar historial propio: solo clientes
@router.get(
    "/historial/cliente/",
    response_model=list[ReservaResponse],
    summary="Consultar historial de reservas del cliente",
    description="""
    Requisito funcional:
    Permite al cliente consultar su propio historial de reservas.

    Roles autorizados:
    - CLIENTE: puede consultar únicamente sus propias reservas.

    Autenticación y permisos:
    - Requiere autenticación mediante token JWT.
    - El sistema verifica que el usuario tenga el rol CLIENTE.
    - Si el usuario tiene otro rol, se rechaza la solicitud.

    Respuesta:
    Retorna una lista con las reservas asociadas al cliente autenticado.
    """,
    response_description="Lista de reservas del cliente autenticado."
)
def consultar_historial_cliente(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != UserRole.CLIENTE:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo los clientes pueden consultar su propio historial."
        )

    return obtener_historial_por_cliente(db, current_user.id)


# Registrar reserva
@router.post(
    "/",
    response_model=ReservaResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Registrar una nueva reserva",
    description="""
    Requisito funcional:
    Permite registrar una nueva reserva en el restaurante.

    Roles autorizados:
    - Usuario autenticado: puede realizar una solicitud de reserva.
    - La validación del rol y las condiciones del cliente se realizan en el servicio.

    Autenticación:
    - Requiere autenticación mediante token JWT.
    - La información del usuario autenticado se obtiene del token.

    Datos de entrada:
    - Fecha de la reserva.
    - Hora de la reserva.
    - Cantidad de personas.
    - Información necesaria para asociar la reserva.

    Validaciones:
    - Se validan las condiciones necesarias para registrar la reserva.
    - Se comprueba que la información enviada sea válida.
    - Las reglas de negocio se gestionan en el servicio de reservas.

    Respuesta:
    Retorna los datos de la reserva creada.
    """,
    response_description="Reserva registrada correctamente."
)
def registrar_reserva(
    datos: ReservaCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        return crear_reserva(db, datos, current_user)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )


# Actualizar estado de reserva: solo personal autorizado
@router.patch(
    "/{reserva_id}/estado/",
    response_model=ReservaResponse,
    summary="Actualizar el estado de una reserva",
    description="""
    Requisito funcional:
    Permite modificar el estado de una reserva registrada en el sistema.

    Roles autorizados:
    - Personal autorizado: puede actualizar el estado de las reservas.
    Mesero, Cajero, Cocinero y Administrador

    Autenticación y permisos:
    - Requiere autenticación mediante token JWT.
    - El acceso está restringido al personal autorizado mediante require_staff.

    Parámetros:
    - reserva_id: identificador de la reserva que se desea actualizar.
    - estado: nuevo estado que se asignará a la reserva.

    Validaciones:
    - Se verifica que la reserva exista.
    - Se valida que el nuevo estado sea permitido.
    - Si la reserva no existe, se retorna un error 404.

    Respuesta:
    Retorna la información de la reserva con su estado actualizado.
    """,
    response_description="Información de la reserva actualizada."
)
def cambiar_estado_reserva(
    reserva_id: int,
    datos: ReservaEstadoUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff)
):
    try:
        reserva_actualizada = actualizar_estado_reserva(
            db,
            reserva_id,
            datos.estado
        )

        if not reserva_actualizada:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="La reserva no existe"
            )

        return reserva_actualizada

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )
