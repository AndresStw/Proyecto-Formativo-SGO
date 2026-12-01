from sqlalchemy import Boolean, Column, Date, Integer, JSON, String, Text, true

from app.infrastructure.database.base import Base


class TipoPlato(Base):
    __tablename__ = "tipo_plato"

    idTipo_Plato = Column(Integer, primary_key=True, autoincrement=True)
    nombre_tipo = Column(String(45), nullable=False)

# CATÁLOGOS DE PEDIDOS (EP-03)

class modalidadPedido(Base):
    __tablename__ = "modalidad_pedido"

    id_modalidad = Column(Integer, primary_key=True, autoincrement=True)
    nombre_modalidad = Column("nombreModalidad", String(45), nullable=False)
    descripcion = Column(Text, nullable=True)

class Estado_Pedido(Base):
    __tablename__ = "estado_pedido"

    id_estado = Column("idEstado_Pedido", Integer, primary_key=True, autoincrement=True)
    nombre_estado = Column(String(45), unique=True, nullable=False)


class MetodoPago(Base):
    __tablename__ = "metodospago"

    idMetodoPago = Column(Integer, primary_key=True, autoincrement=True)
    metodo = Column(String(45), nullable=False)
    activo = Column(Boolean, nullable=False, default=True, server_default=true())


class MenuDiario(Base):
    __tablename__ = "menu_diario"

    fecha = Column(Date, primary_key=True)
    productos = Column(JSON, nullable=False)
