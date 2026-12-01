"""
Acceso a datos de pedidos (EP-03).

Solo consulta y guarda; las reglas de negocio están en
app/services/pedidos.py.
"""

from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session, selectinload

from app.domain.enums.pedidos import EstadoPedidoNombre
from app.domain.enums.user_role import UserRole
from app.models.catalogos import Estado_Pedido, MetodoPago, modalidadPedido
from app.models.mesa import Mesa
from app.models.pedido import Pedido, Venta
from app.models.plato import Plato


ESTADOS_ACTIVOS = (
    EstadoPedidoNombre.PENDIENTE.value,
    EstadoPedidoNombre.EN_PREPARACION.value,
    EstadoPedidoNombre.LISTO.value,
)


def get_modalidad_por_nombre(
    db: Session, nombre: str
) -> modalidadPedido | None:
    """Busca una modalidad por su nombre (ejemplo: 'Domicilio')."""
    return db.scalar(
        select(modalidadPedido).where(
            modalidadPedido.nombre_modalidad == nombre
        )
    )


def get_estado_por_nombre(db: Session, nombre: str) -> Estado_Pedido | None:
    """Busca un estado por su nombre (ej. 'Pendiente')."""
    return db.scalar(
        select(Estado_Pedido).where(Estado_Pedido.nombre_estado == nombre)
    )


def get_metodo_pago_por_nombre(db: Session, nombre: str) -> MetodoPago | None:
    """Busca un método de pago por su nombre."""
    return db.scalar(
        select(MetodoPago).where(MetodoPago.metodo == nombre)
    )


def get_plato_por_id(db: Session, id_plato: int) -> Plato | None:
    """Busca un plato por su id."""
    return db.scalar(
        select(Plato).where(Plato.idPlato == id_plato)
    )


def get_mesa_por_id(
    db: Session, mesa_id: int, *, bloquear: bool = False
) -> Mesa | None:
    """Busca una mesa por su id, opcionalmente bloqueando la fila."""
    consulta = select(Mesa).where(Mesa.id_mesa == mesa_id)

    if bloquear:
        consulta = consulta.with_for_update()

    return db.scalar(consulta)


def _cargar_relaciones():
    """Trae el pedido con detalles, estado, modalidad, método y mesa."""
    return (
        selectinload(Pedido.detalles),
        selectinload(Pedido.estado),
        selectinload(Pedido.modalidad),
        selectinload(Pedido.metodo_pago),
        selectinload(Pedido.mesa),
    )

# Bloquear el pedido mientras se registra el pago,
# para reductir el riesgos de cobrarlo dos veces

def get_pedido_por_id(
    db: Session,
    pedido_id: int,
    *,
    bloquear: bool = False,
) -> Pedido | None:
    """Trae un pedido completo por su id, opcionalmente bloqueando su fila."""

    consulta = (
        select(Pedido)
        .where(Pedido.id_pedido == pedido_id)
        .options(*_cargar_relaciones())
        .execution_options(populate_existing=True)
    )

    if bloquear:
        consulta = consulta.with_for_update()

    return db.scalar(consulta)


def listar_pedidos_por_usuario(db: Session, id_usuario: int) -> list[Pedido]:
    """Historial de un usuario, del más reciente al más antiguo."""
    return list(
        db.scalars(
            select(Pedido)
            .where(Pedido.id_usuario == id_usuario)
            .order_by(Pedido.fecha_hora.desc(), Pedido.id_pedido.desc())
            .options(*_cargar_relaciones())
        ).all()
    )


def listar_pedidos_por_mesero(
    db: Session, id_mesero: int
) -> list[Pedido]:
    """Pedidos creados por un mesero, del más reciente al más antiguo."""
    return list(
        db.scalars(
            select(Pedido)
            .where(or_(
                Pedido.mesa.has(Mesa.mesero_id_mesero == id_mesero),
                (Pedido.id_mesa.is_(None) & (Pedido.id_mesero == id_mesero)),
            ))
            .order_by(Pedido.fecha_hora.desc(), Pedido.id_pedido.desc())
            .options(*_cargar_relaciones())
        ).all()
    )


def listar_todos_los_pedidos(db: Session, estados: tuple[str, ...] | None = None) -> list[Pedido]:
    """Lista todos los pedidos, del más reciente al más antiguo."""
    consulta = select(Pedido).order_by(Pedido.fecha_hora.desc(), Pedido.id_pedido.desc())
    if estados is not None:
        consulta = consulta.join(Pedido.estado).where(Estado_Pedido.nombre_estado.in_(estados))
    return list(db.scalars(consulta.options(*_cargar_relaciones())))


# Consultar pedidos por medio de tarjeta RF-PED-001

def listar_pedidos_pendientes(db: Session) -> list[Pedido]:
    """Lista los pedidos pendientes, del más antiguo al más reciente."""

    return list(
        db.scalars(
            select(Pedido)
            .join(Pedido.estado)
            .where(
                Estado_Pedido.nombre_estado
                == EstadoPedidoNombre.PENDIENTE.value
            )
            .order_by(Pedido.fecha_hora.asc(), Pedido.id_pedido.asc())
            .options(*_cargar_relaciones())
        ).all()
    )

# Listar pedidos y enviar una notificación

def _filtro_listos(id_mesero: int | None):
    if id_mesero is None:
        return and_(
            Estado_Pedido.nombre_estado.in_((EstadoPedidoNombre.LISTO.value, EstadoPedidoNombre.ENTREGADO.value)),
            ~Pedido.venta.has(),
        )
    return and_(
        Estado_Pedido.nombre_estado == EstadoPedidoNombre.LISTO.value,
        or_(
            Pedido.mesa.has(Mesa.mesero_id_mesero == id_mesero),
            (Pedido.id_mesa.is_(None) & (Pedido.id_mesero == id_mesero)),
        ),
    )


def listar_pedidos_listos(db: Session, id_mesero: int | None = None) -> list[Pedido]:
    """Devuelve pedidos por servir o, para Caja, los cobrables sin venta."""
    consulta = select(Pedido).join(Pedido.estado).where(_filtro_listos(id_mesero))
    return list(db.scalars(
        consulta.order_by(Pedido.fecha_hora.asc(), Pedido.id_pedido.asc()).options(*_cargar_relaciones())
    ))


def estados_para_eventos(db: Session, role: UserRole, user_id: int) -> list[dict]:
    consulta = select(Pedido.id_pedido, Estado_Pedido.nombre_estado).join(Pedido.estado)
    if role == UserRole.MESERO:
        filtro = _filtro_listos(user_id)
    elif role == UserRole.CAJERO:
        filtro = _filtro_listos(None)
    elif role == UserRole.COCINERO:
        filtro = Estado_Pedido.nombre_estado.in_(ESTADOS_ACTIVOS[:2])
    else:
        filtro = or_(
            Estado_Pedido.nombre_estado.in_(ESTADOS_ACTIVOS),
            and_(Estado_Pedido.nombre_estado == EstadoPedidoNombre.PAGADO.value, Pedido.hora_entrega.is_(None)),
        )
    return [
        {"id": pedido, "estado": estado}
        for pedido, estado in db.execute(consulta.where(filtro).order_by(Pedido.id_pedido))
    ]


def get_venta_por_pedido(db: Session, pedido_id: int) -> Venta | None:
    """Busca si un pedido ya tiene una venta registrada."""
    return db.scalar(
        select(Venta).where(Venta.idPedido == pedido_id)
    )
