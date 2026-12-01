"""
Esquemas de pedidos (EP-03).

- El mesero crea pedidos presenciales: modalidad "Mesa" o "Para llevar".
- El cliente crea pedidos en línea a domicilio.
El usuario autenticado se toma del token JWT.
"""

from datetime import datetime

from pydantic import BaseModel, Field, model_validator

from app.domain.enums.pedidos import (
    EstadoPedidoNombre,
    ModalidadPedidoNombre,
)


class PedidoLocalCreate(BaseModel):
    """Datos para un pedido presencial creado por el mesero."""

    modalidad: ModalidadPedidoNombre
    metodo_pago: str = Field(min_length=1, max_length=45)
    id_mesa: int | None = Field(default=None, gt=0)
    id_plato: int = Field(gt=0)
    cantidad: int = Field(ge=1, le=50)
    observaciones: str | None = Field(default=None, max_length=255)

    @model_validator(mode="after")
    def validar_pedido_local(self) -> "PedidoLocalCreate":
        if self.modalidad not in (
            ModalidadPedidoNombre.MESA,
            ModalidadPedidoNombre.PARA_LLEVAR,
        ):
            raise ValueError(
                "Un pedido presencial solo puede ser de mesa o para llevar."
            )

        if self.modalidad == ModalidadPedidoNombre.MESA:
            if self.id_mesa is None:
                raise ValueError(
                    "La mesa es obligatoria para pedidos de mesa."
                )
        else:
            self.id_mesa = None

        observaciones = (self.observaciones or "").strip()
        self.observaciones = observaciones or None

        return self


class PedidoDomicilioCreate(BaseModel):
    """Datos para un pedido en línea a domicilio creado por el cliente."""

    metodo_pago: str = Field(min_length=1, max_length=45)
    direccion_entrega: str = Field(min_length=1, max_length=255)
    id_plato: int = Field(gt=0)
    cantidad: int = Field(ge=1, le=50)
    observaciones: str | None = Field(default=None, max_length=255)

    @model_validator(mode="after")
    def validar_pedido_domicilio(self) -> "PedidoDomicilioCreate":
        direccion = self.direccion_entrega.strip()

        if not direccion:
            raise ValueError(
                "La dirección de entrega es obligatoria para domicilios."
            )

        self.direccion_entrega = direccion

        observaciones = (self.observaciones or "").strip()
        self.observaciones = observaciones or None

        return self


class PedidoResponse(BaseModel):
    """Pedido completo con una sola línea de detalle."""

    id_pedido: int
    fecha_hora: datetime | None
    estado: str
    modalidad: str
    id_usuario: int | None
    id_mesero: int | None
    id_mesa: int | None
    id_plato: int | None
    cantidad: int
    observaciones: str | None
    direccion_entrega: str | None
    metodo_pago: str | None
    precio_unitario: float
    subtotal: float
    total: float
    hora_entrega: datetime | None

    @classmethod
    def desde_modelo(cls, pedido) -> "PedidoResponse":
        detalle = pedido.detalles[0] if pedido.detalles else None
        precio = float(detalle.precio_unitario) if detalle else 0.0
        cantidad = detalle.cantidad if detalle else 0
        subtotal = round(precio * cantidad, 2)
        total = round(
            sum(
                float(item.precio_unitario) * item.cantidad
                for item in pedido.detalles
            ),
            2,
        )

        return cls(
            id_pedido=pedido.id_pedido,
            fecha_hora=pedido.fecha_hora,
            estado=pedido.estado.nombre_estado,
            modalidad=pedido.modalidad.nombre_modalidad,
            id_usuario=pedido.id_usuario,
            id_mesero=pedido.id_mesero,
            id_mesa=pedido.id_mesa,
            id_plato=detalle.id_plato if detalle else None,
            cantidad=cantidad,
            observaciones=detalle.observaciones if detalle else None,
            direccion_entrega=pedido.direccion_entrega,
            metodo_pago=pedido.metodo_pago.metodo if pedido.metodo_pago else None,
            precio_unitario=precio,
            subtotal=subtotal,
            total=total,
            hora_entrega=pedido.hora_entrega,
        )


class PedidoStatusUpdate(BaseModel):
    """Cuerpo del PATCH: el nuevo estado."""

    estado: EstadoPedidoNombre


class PedidoPagoCreate(BaseModel):
    """Datos para registrar el pago de un pedido."""

    metodo_pago: str = Field(min_length=1, max_length=45)
