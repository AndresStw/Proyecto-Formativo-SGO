
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from app.repositories import reservas as reserva_repository
from app.models.user import User
from app.domain.enums.user_role import UserRole


# ! Crear una reserva
def crear_reserva(db: Session, datos, current_user: User):

    # 1. Verificar que el usuario sea un cliente activo
    if (
        current_user.role != UserRole.CLIENTE
        or not current_user.is_active
    ):
        raise ValueError("Solo los clientes activos pueden realizar reservas")

    # 2. Verificar que la mesa exista
    mesa = reserva_repository.obtener_mesa(
        db,
        datos.mesa_id_mesa
    )

    if not mesa:
        raise ValueError("La mesa seleccionada no existe")

    # 3. Verificar que la mesa esté disponible para reservas
    if mesa.estado.lower() == "fuera de servicio":
        raise ValueError("La mesa está fuera de servicio")

    # 4. Verificar capacidad
    if datos.cantidad_personas > mesa.capacidad:
        raise ValueError(
            "La cantidad de personas supera la capacidad de la mesa"
        )

    
    # 5. Construir fecha y hora de la reserva
    zona_colombia = ZoneInfo("America/Bogota")

    fecha_hora_inicio = datetime.combine(
        datos.fecha,
        datos.hora
    )

    # Si la hora recibida tiene zona horaria, convertirla a Colombia
    if fecha_hora_inicio.tzinfo is not None:
        fecha_hora_inicio = fecha_hora_inicio.astimezone(
            zona_colombia
        ).replace(tzinfo=None)

    # Obtener la hora actual de Colombia sin zona horaria
    ahora = datetime.now(zona_colombia).replace(tzinfo=None)


    # 6. Verificar que la fecha y hora sean futuras
    if fecha_hora_inicio <= ahora:
        raise ValueError(
            "La fecha y hora de la reserva deben ser futuras"
        )

    # 7. Calcular duración de la reserva (2 horas)
    fecha_hora_fin = fecha_hora_inicio + timedelta(hours=2)

    # 8. Consultar reservas existentes
    reservas = reserva_repository.obtener_reservas_por_mesa_y_fecha(
        db,
        datos.mesa_id_mesa,
        datos.fecha
    )

    # 9. Verificar cruces de horarios
    for reserva in reservas:

        # Las reservas pendientes y confirmadas bloquean el horario
        if reserva.estado not in ["Pendiente", "Confirmada"]:
            continue

        reserva_inicio = datetime.combine(
            reserva.fecha,
            reserva.hora
        )

        reserva_fin = reserva_inicio + timedelta(hours=2)

        if (
            fecha_hora_inicio < reserva_fin
            and fecha_hora_fin > reserva_inicio
        ):
            raise ValueError(
                "La mesa ya tiene una reserva en ese horario"
            )

    # 10. Preparar los datos
    nuevos_datos = datos.model_dump()
    nuevos_datos["cliente_id_cliente"] = current_user.id

    # 11. Crear la reserva
    return reserva_repository.crear_reserva(
        db,
        nuevos_datos
    )


# ! Obtener historial de reservas
def obtener_historial_reservas(db: Session):
    return reserva_repository.obtener_historial_reservas(db)


# ! Obtener historial por cliente
def obtener_historial_por_cliente(db: Session, cliente_id: int):
    return reserva_repository.obtener_historial_por_cliente(
        db,
        cliente_id
    )


# ! Actualizar el estado de reserva
def actualizar_estado_reserva(
    db: Session,
    reserva_id: int,
    nuevo_estado: str
):

    estados_permitidos = {
        "Pendiente": ["Confirmada", "Cancelada"],
        "Confirmada": ["En curso", "Cancelada", "No asistió"],
        "En curso": ["Finalizada"],
        "Finalizada": [],
        "Cancelada": [],
        "No asistió": []
    }

    # 1. Buscar la reserva
    reserva = reserva_repository.obtener_reserva_por_id(
        db,
        reserva_id
    )

    if not reserva:
        raise ValueError("La reserva no existe")

    # 2. Validar el estado
    if nuevo_estado not in estados_permitidos:
        raise ValueError("El estado seleccionado no es válido")

    # 3. Validar transición
    if nuevo_estado not in estados_permitidos[reserva.estado]:
        raise ValueError(
            f"No se puede cambiar de {reserva.estado} a {nuevo_estado}"
        )

    # 4. Obtener la mesa asociada
    mesa = reserva_repository.obtener_mesa(
        db,
        reserva.mesa_id_mesa
    )

    if not mesa:
        raise ValueError("La mesa asociada a la reserva no existe")

    # 5. Ocupar la mesa cuando la reserva inicia
    if nuevo_estado == "En curso":

        if mesa.estado.lower() != "libre":
            raise ValueError(
                "La mesa no está disponible para iniciar la reserva"
            )

        mesa.estado = "Ocupado"

    # 6. Liberar la mesa cuando la reserva finaliza
    elif nuevo_estado == "Finalizada":
        mesa.estado = "libre"

    # 7. Guardar los cambios
    return reserva_repository.actualizar_estado_reserva(
        db,
        reserva_id,
        nuevo_estado
    )
