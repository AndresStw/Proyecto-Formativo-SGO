"""Control de apertura y cierre diario de caja."""

from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer

from app.infrastructure.database.base import Base


class CajaDia(Base):
    __tablename__ = "caja_dia"

    fecha = Column(Date, primary_key=True)
    cerrada_en = Column(DateTime, nullable=True)
    cerrada_por = Column(Integer, ForeignKey("users.id"), nullable=True)
