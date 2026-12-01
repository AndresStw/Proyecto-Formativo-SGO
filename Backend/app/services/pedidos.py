
"""
Servicio de pedidos (EP-03).

Reglas de negocio:
- El mesero crea pedidos presenciales (mesa o para llevar).
- El cliente crea pedidos en línea a domicilio.
- Validación del plato, del método de pago y de la mesa elegida.
- Registro del pedido con estado inicial "Pendiente".
- Historial del usuario y del mesero.
- Cambio de estado respetando permisos y transiciones.
"""

from sqlalchemy import func
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.domain.enums.pedidos import EstadoPedidoNombre, ModalidadPedidoNombre
from app.domain.enums.user_role import UserRole
from app.core.horario import ZONA_RESTAURANTE
from app.models.pedido import Detalle_Pedido, Pedido, Venta
from app.models.user import User
from app.repositories import pedidos as repo
from app.schemas import pedidos as schemas
from app.services.caja import CajaCerradaError, bloquear_caja_abierta
from datetime import datetime
from decimal import Decimal


class PedidoError(Exception):
    """Error base de las reglas de negocio de pedidos."""


class CatalogoNoConfiguradoError(PedidoError):
    """Faltan modalidades, estados o métodos de pago en la base de datos."""


class MetodoPagoNoDisponibleError(PedidoError):
    """El medio de pago no existe o está inactivo."""


class PlatoNoEncontradoError(PedidoError):
    """El plato enviado no existe."""


class PlatoNoDisponibleError(PedidoError):
    """El plato enviado está agotado."""


class MesaNoEncontradaError(PedidoError):
    """La mesa enviada no existe."""


class MesaNoDisponibleError(PedidoError):
    """La mesa enviada no está libre."""


class PedidoNoEncontradoError(PedidoError):
    """El pedido no existe o no es del usuario."""


class TransicionInvalidaError(PedidoError):
    """Salto de estado no permitido."""


class PermisoDenegadoError(PedidoError):
    """El usuario no puede hacer ese cambio."""


ROLES_STAFF = {UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.COCINERO}

# Roles que reciben únicamente notificaciones.

ROLES_NOTIFICACION = {
    UserRole.MESERO,
    UserRole.CAJERO,
}

TRANSICIONES: dict[EstadoPedidoNombre, set[EstadoPedidoNombre]] = {
    EstadoPedidoNombre.PENDIENTE: {
        EstadoPedidoNombre.EN_PREPARACION,
        EstadoPedidoNombre.CANCELADO,
    },
    EstadoPedidoNombre.EN_PREPARACION: {
        EstadoPedidoNombre.LISTO,
        EstadoPedidoNombre.CANCELADO,
    },
    EstadoPedidoNombre.LISTO: {
        EstadoPedidoNombre.ENTREGADO,
    },
    EstadoPedidoNombre.PAGADO: {
        EstadoPedidoNombre.ENTREGADO,
    },
    EstadoPedidoNombre.ENTREGADO: set(),
    EstadoPedidoNombre.CANCELADO: set(),
}

ESTADOS_QUE_LIBERAN_MESA = {
    EstadoPedidoNombre.ENTREGADO,
    EstadoPedidoNombre.CANCELADO,
}


def obtener_modalidad(db: Session, nombre: str):
    """Busca una modalidad en la base de datos."""

    modalidad = repo.get_modalidad_por_nombre(db, nombre)

    if modalidad is None:
        raise CatalogoNoConfiguradoError(
            f"La modalidad '{nombre}' no existe en la base de datos. "
            "Ejecuta: python -m scripts.seed_pedidos"
        )

    return modalidad


def _obtener_estado_inicial(db: Session):
    """Estado con el que nace todo pedido: Pendiente."""

    estado = repo.get_estado_por_nombre(
        db, EstadoPedidoNombre.PENDIENTE.value
    )

    if estado is None:
        raise CatalogoNoConfiguradoError(
            "El estado 'Pendiente' no existe en la base de datos. "
            "Ejecuta: python -m scripts.seed_pedidos"
        )

    return estado


def _obtener_metodo_pago(db: Session, metodo):
    """Valida que el método de pago exista en el catálogo."""

    metodo_pago = repo.get_metodo_pago_por_nombre(db, metodo.strip())

    if metodo_pago is None or not metodo_pago.activo:
        raise MetodoPagoNoDisponibleError("Selecciona un método de pago activo.")

    return metodo_pago


def _obtener_plato(db: Session, id_plato: int):
    """Valida que el plato exista y esté disponible."""

    plato = repo.get_plato_por_id(db, id_plato)

    if plato is None:
        raise PlatoNoEncontradoError("El plato no existe.")

    if not plato.disponible:
        raise PlatoNoDisponibleError("El plato no está disponible.")

    return plato


def _guardar_pedido(db: Session, pedido: Pedido) -> Pedido:
    """Persiste el pedido y lo devuelve con sus relaciones cargadas."""

    try:
        db.add(pedido)
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise

    return repo.get_pedido_por_id(db, pedido.id_pedido)


def crear_pedido_local(
    db: Session, mesero: User, data: schemas.PedidoLocalCreate
) -> Pedido:
    """Registra un pedido presencial creado por el mesero autenticado."""

    modalidad = obtener_modalidad(db, data.modalidad.value)
    estado_inicial = _obtener_estado_inicial(db)
    metodo_pago = _obtener_metodo_pago(db, data.metodo_pago)
    plato = _obtener_plato(db, data.id_plato)

    mesa = None

    if data.modalidad == ModalidadPedidoNombre.MESA:
        mesa = repo.get_mesa_por_id(db, data.id_mesa, bloquear=True)

        if mesa is None:
            raise MesaNoEncontradaError("La mesa no existe.")

        if mesa.estado.strip().lower() != "libre":
            raise MesaNoDisponibleError(
                "La mesa seleccionada no está disponible."
            )

        if mesa.mesero_id_mesero != mesero.id:
            raise PermisoDenegadoError("La mesa no está asignada a tu cuenta.")

        mesa.estado = "ocupado"

    detalle = Detalle_Pedido(
        id_plato=plato.idPlato,
        cantidad=data.cantidad,
        precio_unitario=plato.precio,
        observaciones=data.observaciones,
    )

    pedido = Pedido(
        id_usuario= None,
        id_mesero=mesero.id,
        id_mesa=mesa.id_mesa if mesa else None,
        id_metodo_pago=metodo_pago.idMetodoPago,
        direccion_entrega=None,
        id_estado=estado_inicial.id_estado,
        id_modalidad=modalidad.id_modalidad,
        detalles=[detalle],
    )

    return _guardar_pedido(db, pedido)


def crear_pedido_domicilio(
    db: Session, cliente: User, data: schemas.PedidoDomicilioCreate
) -> Pedido:
    """Registra un pedido en línea a domicilio creado por el cliente."""

    modalidad = obtener_modalidad(
        db, ModalidadPedidoNombre.DOMICILIO.value
    )
    estado_inicial = _obtener_estado_inicial(db)
    metodo_pago = _obtener_metodo_pago(db, data.metodo_pago)
    plato = _obtener_plato(db, data.id_plato)

    detalle = Detalle_Pedido(
        id_plato=plato.idPlato,
        cantidad=data.cantidad,
        precio_unitario=plato.precio,
        observaciones=data.observaciones,
    )

    pedido = Pedido(
        id_usuario=cliente.id,
        id_mesero=None,
        id_mesa=None,
        id_metodo_pago=metodo_pago.idMetodoPago,
        direccion_entrega=data.direccion_entrega,
        id_estado=estado_inicial.id_estado,
        id_modalidad=modalidad.id_modalidad,
        detalles=[detalle],
    )

    return _guardar_pedido(db, pedido)


def listar_pedidos_usuario(db: Session, user: User) -> list[Pedido]:
    """Historial de pedidos, del más reciente al más antiguo."""

    if user.role == UserRole.MESERO:
        return repo.listar_pedidos_por_mesero(db, user.id)

    if user.role == UserRole.COCINERO:
        return repo.listar_todos_los_pedidos(
            db, (EstadoPedidoNombre.PENDIENTE.value, EstadoPedidoNombre.EN_PREPARACION.value)
        )

    if user.role in ROLES_STAFF:
        return repo.listar_todos_los_pedidos(db)

    return repo.listar_pedidos_por_usuario(db, user.id)


def cambiar_estado(
    db: Session,
    user: User,
    pedido_id: int,
    nuevo_estado: EstadoPedidoNombre,
) -> Pedido:
    """Cambia el estado de un pedido si el usuario puede y la transición es válida."""

    if nuevo_estado == EstadoPedidoNombre.PAGADO:
        raise PermisoDenegadoError("El pago se registra desde Caja.")

    if user.role == UserRole.COCINERO and nuevo_estado not in (
        EstadoPedidoNombre.EN_PREPARACION, EstadoPedidoNombre.LISTO,
    ):
        raise PermisoDenegadoError("Cocina solo puede actualizar la preparación del pedido.")

    pedido = repo.get_pedido_por_id(db, pedido_id, bloquear=True)

    if pedido is None:
        raise PedidoNoEncontradoError("Pedido no encontrado.")

    es_staff = user.role in ROLES_STAFF

    if not es_staff and pedido.id_usuario != user.id:
        raise PedidoNoEncontradoError("Pedido no encontrado.")

    try:
        estado_actual = EstadoPedidoNombre(pedido.estado.nombre_estado)
    except ValueError:
        raise TransicionInvalidaError(
            f"El estado actual '{pedido.estado.nombre_estado}' no es válido."
        )

    if not es_staff:
        if nuevo_estado != EstadoPedidoNombre.CANCELADO:
            raise PermisoDenegadoError(
                "Solo puedes cancelar tus propios pedidos."
            )
        if estado_actual != EstadoPedidoNombre.PENDIENTE:
            raise TransicionInvalidaError(
                "Solo puedes cancelar un pedido mientras está Pendiente."
            )

    if nuevo_estado not in TRANSICIONES[estado_actual]:
        raise TransicionInvalidaError(
            f"No se puede pasar un pedido de '{estado_actual.value}' "
            f"a '{nuevo_estado.value}'."
        )

    estado = repo.get_estado_por_nombre(db, nuevo_estado.value)

    if estado is None:
        raise CatalogoNoConfiguradoError(
            f"El estado '{nuevo_estado.value}' no existe en la base de datos. "
            "Ejecuta: python -m scripts.seed_pedidos"
        )

    pedido.estado = estado

    if nuevo_estado == EstadoPedidoNombre.ENTREGADO:
        pedido.hora_entrega = func.now()

    if nuevo_estado in ESTADOS_QUE_LIBERAN_MESA and pedido.mesa is not None:
        pedido.mesa.estado = "libre"

    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise

    return repo.get_pedido_por_id(db, pedido.id_pedido)


# RF-PED-01: Consultar pedidos pendientes.

def listar_pedidos_pendientes(db: Session, user: User) -> list[Pedido]:
    """Lista los pedidos pendientes para cocina y administradores."""

    if user.role not in ROLES_STAFF:
        raise PermisoDenegadoError(
            "No tienes permisos para consultar los pedidos pendientes."
        )

    return repo.listar_pedidos_pendientes(db)


# RF-PED-03: Notificación de pedidos listos.

def listar_pedidos_listos(db: Session, user: User) -> list[Pedido]:
    """Lista los pedidos listos que puede consultar el mesero o cajero."""

    if user.role not in ROLES_NOTIFICACION:
        raise PermisoDenegadoError(
            "No tienes permisos para consultar los pedidos listos."
        )

    if user.role == UserRole.MESERO:
        return repo.listar_pedidos_listos(db, id_mesero=user.id)

    return repo.listar_pedidos_listos(db)


def registrar_pago(
    db: Session,
    cajero: User,
    pedido_id: int,
    metodo_pago: schemas.PedidoPagoCreate,
) -> Pedido:
    """Registra el pago de un pedido y cambia su estado a Pagado."""

    # Solo el cajero puede registrar pagos.
    if cajero.role != UserRole.CAJERO:
        raise PermisoDenegadoError(
            "Solo el cajero puede registrar pagos."
        )

    # Buscar y bloquear el pedido para evitar cobros simultáneos.
    pedido = repo.get_pedido_por_id(
        db, pedido_id, bloquear=True
    )

    if pedido is None:
        raise PedidoNoEncontradoError("Pedido no encontrado.")

    # El pedido debe estar listo para poder cobrarlo.
    if pedido.estado.nombre_estado not in (EstadoPedidoNombre.LISTO.value, EstadoPedidoNombre.ENTREGADO.value):
        raise TransicionInvalidaError(
            "Solo se pueden cobrar pedidos listos o entregados."
        )

    # Comprobar que el pedido no tenga una venta anterior.
    if repo.get_venta_por_pedido(db, pedido_id) is not None:
        raise TransicionInvalidaError(
            "Este pedido ya tiene un pago registrado."
        )

    # Validar el método de pago.
    metodo = _obtener_metodo_pago(db, metodo_pago.metodo_pago)

    # Calcular el total usando los detalles del pedido.
    total = sum(
        (
            Decimal(str(detalle.precio_unitario))
            * detalle.cantidad
        )
        for detalle in pedido.detalles
    )

    if total <= 0:
        raise TransicionInvalidaError(
            "El total del pedido debe ser mayor que cero."
        )

    momento = datetime.now(ZONA_RESTAURANTE)
    try:
        bloquear_caja_abierta(db, momento.date())
    except CajaCerradaError as error:
        raise TransicionInvalidaError(str(error)) from error

    # Crear el registro de venta.
    venta = Venta(
        fecha=momento.replace(tzinfo=None),
        total=total,
        idPedido=pedido.id_pedido,
        idCajero=cajero.id,
        idMetodoPago=metodo.idMetodoPago,
    )

    # Actualizar el pedido.
    estado_pagado = repo.get_estado_por_nombre(
        db, EstadoPedidoNombre.PAGADO.value
    )

    if estado_pagado is None:
        raise CatalogoNoConfiguradoError(
            "El estado 'Pagado' no existe en la base de datos."
        )

    pedido.id_metodo_pago = metodo.idMetodoPago
    pedido.estado = estado_pagado

    try:
        db.add(venta)
        db.commit()
        db.refresh(pedido)

    except SQLAlchemyError:
        db.rollback()
        raise

    return repo.get_pedido_por_id(db, pedido.id_pedido)