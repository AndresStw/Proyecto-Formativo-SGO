"""
Carga las 4 categorías y los 21 platos del menú (EP-02).

Uso (desde la carpeta Backend):
    python -m scripts.seed_platos
"""

import json
from decimal import Decimal
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.infrastructure.database.session import SessionLocal
from app.models.catalogos import TipoPlato
from app.models.plato import Plato


RUTA_DATOS = Path(__file__).with_name("menuData.json")


def _leer_datos(ruta: Path) -> dict:
    return json.loads(ruta.read_text(encoding="utf-8"))


def _decimal(valor) -> Decimal | None:
    if valor is None:
        return None
    return Decimal(str(valor))


def sembrar_platos(db: Session, ruta: Path = RUTA_DATOS) -> dict:
    """Inserta o actualiza categorías y platos del menú sin duplicarlos."""
    datos = _leer_datos(ruta)
    categorias_por_id_json: dict[int, TipoPlato] = {}
    resumen = {
        "categorias_creadas": 0,
        "categorias_actualizadas": 0,
        "platos_creados": 0,
        "platos_actualizados": 0,
    }

    for categoria_json in datos.get("categorias", []):
        nombre = categoria_json["nombre_tipo"].strip()
        categoria = db.scalar(
            select(TipoPlato).where(TipoPlato.nombre_tipo == nombre)
        )

        if categoria is None:
            categoria = TipoPlato(nombre_tipo=nombre)
            db.add(categoria)
            db.flush()
            resumen["categorias_creadas"] += 1

        categorias_por_id_json[categoria_json["idTipo_Plato"]] = categoria

    for plato_json in datos.get("platos", []):
        id_categoria_json = plato_json["Tipo_Plato_idTipo_Plato"]
        categoria = categorias_por_id_json.get(id_categoria_json)

        if categoria is None:
            raise ValueError(
                "El plato "
                f"'{plato_json['nombre']}' referencia una categoría "
                f"desconocida: {id_categoria_json}"
            )

        nombre = plato_json["nombre"].strip()
        plato = db.scalar(select(Plato).where(Plato.nombre == nombre))

        if plato is None:
            plato = Plato(nombre=nombre)
            db.add(plato)
            resumen["platos_creados"] += 1
        else:
            resumen["platos_actualizados"] += 1

        plato.descripcion = plato_json.get("descripcion")
        plato.precio = _decimal(plato_json["precio"])
        plato.disponible = bool(plato_json.get("disponible", True))
        plato.imagen = plato_json.get("imagen")
        plato.calorias = plato_json.get("calorias")
        plato.rating = _decimal(plato_json.get("rating"))
        plato.tiempo = plato_json.get("tiempo")
        plato.Tipo_Plato_idTipo_Plato = categoria.idTipo_Plato

    db.flush()
    return resumen


def main() -> None:
    db = SessionLocal()

    try:
        resumen = sembrar_platos(db)
        db.commit()
        print("Menú cargado correctamente:")
        print(f"  - Categorías creadas: {resumen['categorias_creadas']}")
        print(f"  - Platos creados: {resumen['platos_creados']}")
        print(f"  - Platos actualizados: {resumen['platos_actualizados']}")

    except (OSError, ValueError, json.JSONDecodeError, SQLAlchemyError) as error:
        db.rollback()
        print(f"Error al sembrar el menú: {error}")
        raise

    finally:
        db.close()


if __name__ == "__main__":
    main()
