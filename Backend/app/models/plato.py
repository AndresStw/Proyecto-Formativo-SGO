from sqlalchemy import DECIMAL, Boolean, Column, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.infrastructure.database.base import Base
from app.models.catalogos import TipoPlato


class Plato(Base):
    __tablename__ = "plato"

    idPlato = Column(Integer, primary_key=True, autoincrement=True)
    nombre = Column(String(45), nullable=False)
    descripcion = Column(Text, nullable=True)
    precio = Column(DECIMAL(10, 2), nullable=False)
    disponible = Column(Boolean, nullable=True, default=True)
    imagen = Column(String(255), nullable=True)
    calorias = Column(Integer, nullable=True)
    rating = Column(DECIMAL(2, 1), nullable=True)
    tiempo = Column(String(20), nullable=True)

    Tipo_Plato_idTipo_Plato = Column(
        Integer,
        ForeignKey("tipo_plato.idTipo_Plato"),
        nullable=False,
    )

    tipo_plato = relationship(TipoPlato)
