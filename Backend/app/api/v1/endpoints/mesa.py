
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.infrastructure.database.session import get_db
from app.schemas.mesa import (
    MesaCreate,
    MesaUpdate,
    MesaResponse,
    MesaEstadoUpdate
)
from app.services import mesa as mesa_service
from app.api.dependencies import get_current_user, require_admin, require_staff
from app.models.user import User
from app.domain.enums.user_role import UserRole


router = APIRouter(prefix="/mesas", tags=["Mesas"])


# Consultar todas las mesas
@router.get(
    "/",
    response_model=list[MesaResponse],
    summary="Consultar todas las mesas",
    description="""
    Requisito funcional:
    Permite consultar las mesas registradas en el sistema del restaurante.

    Roles autorizados:
    - Usuarios autenticados: pueden consultar la lista de mesas.

    Autenticación y permisos:
    - Requiere autenticación mediante token JWT.
    - El usuario debe estar autenticado para acceder al listado.

    Respuesta:
    Retorna una lista con la información de las mesas registradas.
    """,
    response_description="Lista de mesas registradas."
)
def listar_mesas(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    mesas = mesa_service.obtener_mesas(db)
    if current_user.role == UserRole.MESERO:
        return [mesa for mesa in mesas if mesa.mesero_id_mesero == current_user.id]
    return mesas


# Consultar una mesa por su identificador
@router.get(
    "/{mesa_id}",
    response_model=MesaResponse,
    summary="Consultar una mesa por su identificador",
    description="""
    Requisito funcional:
    Permite consultar la información de una mesa específica.

    Roles autorizados:
    - Usuarios autenticados: pueden consultar la información de una mesa.

    Autenticación y permisos:
    - Requiere autenticación mediante token JWT.

    Parámetros:
    - mesa_id: identificador de la mesa que se desea consultar.

    Validaciones:
    - Se verifica que la mesa exista.
    - Si la mesa no existe, se retorna un error 404.

    Respuesta:
    Retorna la información correspondiente a la mesa consultada.
    """,
    response_description="Información de la mesa consultada."
)
def consultar_mesa(
    mesa_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        return mesa_service.obtener_mesa_por_id(db, mesa_id)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error)
        )


# Registrar una nueva mesa
@router.post(
    "/",
    response_model=MesaResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Registrar una nueva mesa",
    description="""
    Requisito funcional:
    Permite registrar una nueva mesa en el sistema del restaurante.

    Roles autorizados:
    - ADMIN: puede registrar nuevas mesas.
    - SUPER_ADMIN: puede registrar nuevas mesas, si está incluido en require_admin.

    Autenticación y permisos:
    - Requiere autenticación mediante token JWT.
    - El acceso está protegido mediante require_admin.

    Datos de entrada:
    - Información de la mesa según el esquema MesaCreate.
    - Número de mesa.
    - Capacidad de personas.
    - Demás campos definidos en el esquema.

    Validaciones:
    - Se validan los datos enviados.
    - Se comprueban las reglas de negocio antes de registrar la mesa.

    Respuesta:
    Retorna la información de la mesa creada.
    """,
    response_description="Mesa registrada correctamente."
)
def registrar_mesa(
    datos: MesaCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    try:
        return mesa_service.registrar_mesa(db, datos)

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )


# Editar información de una mesa
@router.put(
    "/{mesa_id}",
    response_model=MesaResponse,
    summary="Editar información de una mesa",
    description="""
    Requisito funcional:
    Permite modificar la información de una mesa registrada en el sistema.

    Roles autorizados:
    - ADMIN: puede editar la información de las mesas.
    - SUPER_ADMIN: puede editar la información de las mesas, si está incluido en require_admin.

    Autenticación y permisos:
    - Requiere autenticación mediante token JWT.
    - El acceso está protegido mediante require_admin.

    Parámetros:
    - mesa_id: identificador de la mesa que se desea modificar.
    - datos: información que se actualizará según el esquema MesaUpdate.

    Validaciones:
    - Se verifica que la mesa exista.
    - Se validan los datos enviados.
    - Si la mesa no existe, se retorna un error 404.
    - Si los datos no cumplen las reglas de negocio, se retorna un error 400.

    Respuesta:
    Retorna la información actualizada de la mesa.
    """,
    response_description="Información de la mesa actualizada."
)
def editar_mesa(
    mesa_id: int,
    datos: MesaUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    try:
        return mesa_service.editar_mesa(db, mesa_id, datos)

    except ValueError as error:
        codigo = (
            status.HTTP_404_NOT_FOUND
            if str(error) == "La mesa no existe"
            else status.HTTP_400_BAD_REQUEST
        )

        raise HTTPException(
            status_code=codigo,
            detail=str(error)
        )


# Actualizar estado de una mesa
@router.patch(
    "/{mesa_id}/estado/",
    response_model=MesaResponse,
    summary="Actualizar el estado de una mesa",
    description="""
    Requisito funcional:
    Permite modificar el estado de una mesa según su disponibilidad y utilización en el restaurante.

    Roles autorizados:
    - Personal autorizado: puede actualizar el estado de las mesas mediante require_staff.

    Autenticación y permisos:
    - Requiere autenticación mediante token JWT.
    - El acceso está restringido al personal autorizado.

    Parámetros:
    - mesa_id: identificador de la mesa.
    - estado: nuevo estado que se asignará a la mesa.

    Validaciones:
    - Se verifica que la mesa exista.
    - Se valida que el estado enviado sea permitido.
    - Si la mesa no existe, se retorna un error 404.
    - Si el estado no cumple las reglas de negocio, se retorna un error 400.

    Respuesta:
    Retorna la información de la mesa con su estado actualizado.
    """,
    response_description="Estado de la mesa actualizado correctamente."
)
def cambiar_estado_mesa(
    mesa_id: int,
    datos: MesaEstadoUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff)
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.MESERO):
        raise HTTPException(status_code=403, detail="No tienes permisos para cambiar el estado de mesas.")
    try:
        mesa = mesa_service.obtener_mesa_por_id(db, mesa_id)
        if current_user.role == UserRole.MESERO and mesa.mesero_id_mesero != current_user.id:
            raise HTTPException(status_code=403, detail="La mesa no está asignada a tu cuenta.")
        return mesa_service.actualizar_estado_mesa(
            db,
            mesa_id,
            datos.estado
        )

    except ValueError as error:
        codigo = (
            status.HTTP_404_NOT_FOUND
            if str(error) == "La mesa no existe"
            else status.HTTP_400_BAD_REQUEST
        )

        raise HTTPException(
            status_code=codigo,
            detail=str(error)
        )


# Eliminar una mesa
@router.delete(
    "/{mesa_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar una mesa",
    description="""
    Requisito funcional:
    Permite eliminar una mesa registrada en el sistema del restaurante.

    Roles autorizados:
    - ADMIN: puede eliminar mesas.
    - SUPER_ADMIN: puede eliminar mesas, si está incluido en require_admin.

    Autenticación y permisos:
    - Requiere autenticación mediante token JWT.
    - El acceso está protegido mediante require_admin.

    Parámetros:
    - mesa_id: identificador de la mesa que se desea eliminar.

    Validaciones:
    - Se verifica que la mesa exista.
    - Se aplican las reglas de negocio antes de eliminarla.
    - Si la mesa no existe, se retorna un error 404.
    - Si no se puede realizar la eliminación por una regla de negocio, se retorna un error 400.

    Respuesta:
    Retorna el código 204 cuando la mesa se elimina correctamente.
    """,
    response_description="Mesa eliminada correctamente. No retorna contenido."
)
def eliminar_mesa(
    mesa_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    try:
        mesa_service.eliminar_mesa(db, mesa_id)
        return None

    except ValueError as error:
        codigo = (
            status.HTTP_404_NOT_FOUND
            if str(error) == "La mesa no existe"
            else status.HTTP_400_BAD_REQUEST
        )

        raise HTTPException(
            status_code=codigo,
            detail=str(error)
        )
