
"""
Script de inicialización del inventario de Sabor Caleño.

Funciones:
- Crear el inventario compartido si todavía no existe.
- Registrar los insumos iniciales.
- Evitar duplicados cuando se ejecute nuevamente.
"""

from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError

from app.infrastructure.database.session import SessionLocal
from app.models.inventario import Inventario, Insumo
from app.models.user import User
from app.domain.enums.user_role import UserRole
from app.repositories import inventario as repo


# Insumos iniciales del restaurante.
# Las existencias empiezan en cero para no registrar
# cantidades que todavía no se han comprobado físicamente.

INSUMOS_INICIALES = [
    {
        "nombre": "Arroz",
        "unidadMedida": "kg",
        "stockActual": Decimal("0"),
        "stockMinimo": Decimal("5"),
    },
    {
        "nombre": "Aceite",
        "unidadMedida": "litros",
        "stockActual": Decimal("0"),
        "stockMinimo": Decimal("2"),
    },
    {
        "nombre": "Sal",
        "unidadMedida": "kg",
        "stockActual": Decimal("0"),
        "stockMinimo": Decimal("1"),
    },
    {
        "nombre": "Azúcar",
        "unidadMedida": "kg",
        "stockActual": Decimal("0"),
        "stockMinimo": Decimal("2"),
    },
    {
        "nombre": "Harina",
        "unidadMedida": "kg",
        "stockActual": Decimal("0"),
        "stockMinimo": Decimal("2"),
    },
    {
        "nombre": "Pollo",
        "unidadMedida": "kg",
        "stockActual": Decimal("0"),
        "stockMinimo": Decimal("5"),
    },
    {
        "nombre": "Carne",
        "unidadMedida": "kg",
        "stockActual": Decimal("0"),
        "stockMinimo": Decimal("5"),
    },
    {
        "nombre": "Papa",
        "unidadMedida": "kg",
        "stockActual": Decimal("0"),
        "stockMinimo": Decimal("5"),
    },
    {
        "nombre": "Tomate",
        "unidadMedida": "kg",
        "stockActual": Decimal("0"),
        "stockMinimo": Decimal("2"),
    },
    {
        "nombre": "Cebolla",
        "unidadMedida": "kg",
        "stockActual": Decimal("0"),
        "stockMinimo": Decimal("2"),
    },
    {
        "nombre": "Ajo",
        "unidadMedida": "kg",
        "stockActual": Decimal("0"),
        "stockMinimo": Decimal("1"),
    },
]


def obtener_administrador(db):
    """Busca un administrador activo para crear el inventario."""

    return db.scalar(
        select(User)
        .where(
            User.role.in_([
                UserRole.ADMIN,
                UserRole.SUPER_ADMIN
            ]),
            User.is_active.is_(True)
        )
        .order_by(User.id)
        .limit(1)
    )


def inicializar_inventario():

    db = SessionLocal()

    try:
        print("\nIniciando carga del inventario de Sabor Caleño...")

        # 1. Buscar el inventario compartido.
        inventario = repo.get_inventario_compartido(db)

        # 2. Si no existe, crearlo.
        if inventario is None:

            administrador = obtener_administrador(db)

            if administrador is None:
                print(
                    "\nERROR: No existe un administrador activo."
                )
                print(
                    "Primero debes registrar un administrador "
                    "en el sistema."
                )
                return

            inventario = Inventario(
                idAdministrador=administrador.id
            )

            db.add(inventario)
            db.flush()

            print(
                f"\nInventario compartido creado. "
                f"Responsable: usuario {administrador.id}"
            )

        else:
            print(
                f"\nSe reutilizará el inventario "
                f"existente: {inventario.idInventario}"
            )

        # 3. Registrar únicamente los insumos que no existen.
        creados = 0
        existentes = 0

        for dato in INSUMOS_INICIALES:

            insumo_existente = repo.get_insumo_por_nombre(
                db,
                dato["nombre"],
                inventario.idInventario
            )

            if insumo_existente:
                existentes += 1
                print(f"Ya existe: {dato['nombre']}")
                continue

            nuevo_insumo = Insumo(
                nombre=dato["nombre"],
                unidadMedida=dato["unidadMedida"],
                stockActual=dato["stockActual"],
                stockMinimo=dato["stockMinimo"],
                idInventario=inventario.idInventario
            )

            repo.crear_insumo(db, nuevo_insumo)

            creados += 1
            print(f"Registrado: {dato['nombre']}")

        # 4. Guardar todos los cambios.
        db.commit()

        print("\nCarga del inventario finalizada.")
        print(f"Insumos nuevos: {creados}")
        print(f"Insumos que ya existían: {existentes}")
        print(
            f"Inventario compartido: {inventario.idInventario}"
        )

    except SQLAlchemyError as error:
        db.rollback()
        print("\nError al inicializar el inventario:")
        print(error)

    except Exception as error:
        db.rollback()
        print("\nOcurrió un error inesperado:")
        print(error)

    finally:
        db.close()


if __name__ == "__main__":
    inicializar_inventario()
