"""Nombres y slugs de las categorías del menú."""

CATEGORIA_SLUGS = {
    "Desayunos": "desayunos",
    "Caldos": "caldos",
    "Bebidas": "bebidas",
    "Platos Fuertes": "platos",
}

SLUGS_A_NOMBRE = {
    slug: nombre for nombre, slug in CATEGORIA_SLUGS.items()
}


def slug_categoria(nombre: str) -> str:
    """Devuelve el slug que usa el frontend para una categoría."""
    limpio = (nombre or "").strip()
    return CATEGORIA_SLUGS.get(limpio, limpio.lower().replace(" ", "-"))


def nombre_categoria(valor: str) -> str:
    """Convierte un slug en el nombre real; deja los demás valores igual."""
    limpio = (valor or "").strip()
    return SLUGS_A_NOMBRE.get(limpio.lower(), limpio)
