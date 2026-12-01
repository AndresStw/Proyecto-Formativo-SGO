"""Cierre diario compartido por todos los cajeros del restaurante."""

from datetime import date, datetime, timedelta

from sqlalchemy.dialects.mysql import insert as mysql_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.core.horario import ZONA_RESTAURANTE
from app.models.caja import CajaDia
from app.services.administracion import ventas_periodo


class CajaCerradaError(Exception):
    """El día operativo ya no admite cobros."""


def _bloquear_caja(db: Session, dia: date) -> CajaDia:
    # Una fila única por día serializa el cierre y los cobros concurrentes.
    if db.get_bind().dialect.name == "sqlite":
        insercion = sqlite_insert(CajaDia).values(fecha=dia).on_conflict_do_nothing()
    else:
        insercion = mysql_insert(CajaDia).values(fecha=dia).on_duplicate_key_update(fecha=CajaDia.fecha)
    db.execute(insercion)
    return db.get(CajaDia, dia, with_for_update=True, populate_existing=True)


def bloquear_caja_abierta(db: Session, dia: date) -> None:
    if _bloquear_caja(db, dia).cerrada_en is not None:
        raise CajaCerradaError("La caja del día está cerrada.")


def reporte_caja(db: Session, dia: date) -> dict:
    caja = db.get(CajaDia, dia)
    return {
        "fecha": dia,
        "cerrada_en": caja.cerrada_en if caja else None,
        "cerrada_por": caja.cerrada_por if caja else None,
        "ventas": ventas_periodo(db, dia, dia + timedelta(days=1)),
    }


def cerrar_caja(db: Session, usuario_id: int) -> dict:
    momento = datetime.now(ZONA_RESTAURANTE)
    caja = _bloquear_caja(db, momento.date())
    if caja.cerrada_en is None:
        caja.cerrada_en = momento.replace(tzinfo=None)
        caja.cerrada_por = usuario_id
    db.commit()
    return reporte_caja(db, momento.date())
