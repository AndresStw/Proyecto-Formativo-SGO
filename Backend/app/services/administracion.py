"""Consultas del tablero y del reporte de ventas de EP-05."""

from datetime import date, datetime, time, timedelta

from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.core.horario import ZONA_RESTAURANTE
from app.domain.enums.pedidos import EstadoPedidoNombre
from app.models.catalogos import Estado_Pedido
from app.models.pedido import Pedido, Venta
from app.models.reservas import Reserva
from app.services.inventario import InventarioNoEncontradoError, listar_insumos_bajo_stock



def ventas_periodo(db: Session, inicio: date, fin: date) -> dict:
    cantidad, total = db.execute(
        select(func.count(Venta.idVenta), func.coalesce(func.sum(Venta.total), 0)).where(
            Venta.fecha >= datetime.combine(inicio, time.min),
            Venta.fecha < datetime.combine(fin, time.min),
        )
    ).one()
    return {"cantidad": cantidad, "total": total}


def consultar_reportes(db: Session, dia: date) -> dict:
    inicio_mes = dia.replace(day=1)
    fin_mes = (inicio_mes + timedelta(days=32)).replace(day=1)
    return {
        "fecha": dia,
        "dia": ventas_periodo(db, dia, dia + timedelta(days=1)),
        "mes": ventas_periodo(db, inicio_mes, fin_mes),
    }


def consultar_tablero(db: Session, admin) -> dict:
    dia = datetime.now(ZONA_RESTAURANTE).date()
    estados_activos = (
        EstadoPedidoNombre.PENDIENTE.value,
        EstadoPedidoNombre.EN_PREPARACION.value,
        EstadoPedidoNombre.LISTO.value,
    )
    pedidos = db.scalar(
        select(func.count(Pedido.id_pedido)).join(Pedido.estado).where(
            or_(
                Estado_Pedido.nombre_estado.in_(estados_activos),
                and_(Estado_Pedido.nombre_estado == EstadoPedidoNombre.PAGADO.value, Pedido.hora_entrega.is_(None)),
            )
        )
    )
    reservas = db.scalar(
        select(func.count(Reserva.id_reserva)).where(
            Reserva.fecha == dia,
            Reserva.estado.in_(("Pendiente", "Confirmada")),
        )
    )
    try:
        alertas = listar_insumos_bajo_stock(db, admin)
    except InventarioNoEncontradoError:
        alertas = None

    return {
        "fecha": dia,
        "ventas": ventas_periodo(db, dia, dia + timedelta(days=1)),
        "pedidos_activos": pedidos,
        "reservas_del_dia": reservas,
        "alertas_stock": alertas,
    }
