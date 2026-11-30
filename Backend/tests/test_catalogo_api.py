from sqlalchemy import select

from app.models.plato import Plato
from scripts.seed_platos import sembrar_platos


def _sembrar_menu(db_session):
    resumen = sembrar_platos(db_session)
    db_session.commit()
    return resumen


def _productos(client, url: str = "/api/v1/productos", **params):
    response = client.get(url, params=params)
    assert response.status_code == 200, response.text
    return response.json()


# RF-CAT-01: menú con imagen, precio, tiempo y calorías.

def test_listar_menu_completo(client, db_session):
    _sembrar_menu(db_session)

    productos = _productos(client)

    assert len(productos) == 21

    for producto in productos:
        assert producto["imagen"]
        assert producto["precio"] > 0
        assert producto["tiempo"]
        assert producto["calorias"] is not None
        assert producto["rating"] is not None


# RF-CAT-02: filtro por categoría.

def test_filtrar_por_slug_de_categoria(client, db_session):
    _sembrar_menu(db_session)

    productos = _productos(client, categoria="caldos")

    assert len(productos) == 5
    assert {p["categoria"] for p in productos} == {"caldos"}
    assert {p["nombre_categoria"] for p in productos} == {"Caldos"}


def test_filtrar_por_nombre_de_categoria(client, db_session):
    _sembrar_menu(db_session)

    productos = _productos(client, categoria="Caldos")

    assert len(productos) == 5
    assert all(p["categoria"] == "caldos" for p in productos)


def test_filtrar_por_id_de_categoria(client, db_session):
    _sembrar_menu(db_session)

    categorias = client.get("/api/v1/categorias").json()
    caldos = next(c for c in categorias if c["nombre"] == "Caldos")

    productos = _productos(client, categoria=caldos["id"])

    assert len(productos) == 5
    assert all(p["id_categoria"] == caldos["id"] for p in productos)


def test_categoria_inexistente(client, db_session):
    _sembrar_menu(db_session)

    response = client.get(
        "/api/v1/productos",
        params={"categoria": "postres"},
    )

    assert response.status_code == 404


def test_listar_categorias(client, db_session):
    _sembrar_menu(db_session)

    response = client.get("/api/v1/categorias")

    assert response.status_code == 200
    assert len(response.json()) == 4
    assert {c["categoria"] for c in response.json()} == {
        "desayunos",
        "caldos",
        "bebidas",
        "platos",
    }


# RF-CAT-03: orden por precio.

def test_ordenar_precio_ascendente(client, db_session):
    _sembrar_menu(db_session)

    precios = [p["precio"] for p in _productos(client, orden="asc")]

    assert precios == sorted(precios)


def test_ordenar_precio_descendente(client, db_session):
    _sembrar_menu(db_session)

    precios = [p["precio"] for p in _productos(client, orden="desc")]

    assert precios == sorted(precios, reverse=True)


# RF-CAT-04: buscador por nombre o ingredientes.

def test_buscar_por_ingrediente(client, db_session):
    _sembrar_menu(db_session)

    productos = _productos(client, busqueda="pollo")

    assert productos
    assert "Ajiaco" in {p["nombre"] for p in productos}

    for producto in productos:
        texto = f"{producto['nombre']} {producto['descripcion']}".lower()
        assert "pollo" in texto


def test_buscar_por_nombre_sin_distinguir_mayusculas(client, db_session):
    _sembrar_menu(db_session)

    productos = _productos(client, busqueda="AREPA")

    assert [p["nombre"] for p in productos] == ["Arepa con Panela"]


# RF-CAT-05: platos deshabilitados visibles como no disponibles.

def test_plato_deshabilitado_visible(client, db_session):
    _sembrar_menu(db_session)

    plato = db_session.scalar(
        select(Plato).where(Plato.nombre == "Lulada")
    )
    plato.disponible = False
    db_session.commit()

    productos = _productos(client)
    lulada = next(p for p in productos if p["nombre"] == "Lulada")

    assert lulada["disponible"] is False

    disponibles = _productos(client, solo_disponibles=True)

    assert len(disponibles) == 20
    assert all(p["disponible"] for p in disponibles)


# Detalle por id.

def test_consultar_producto_por_id(client, db_session):
    _sembrar_menu(db_session)

    productos = _productos(client)
    producto = next(p for p in productos if p["nombre"] == "Ajiaco")

    response = client.get(f"/api/v1/productos/{producto['id']}")

    assert response.status_code == 200
    assert response.json()["nombre"] == "Ajiaco"
    assert response.json()["id"] == producto["id"]


def test_producto_inexistente(client, db_session):
    _sembrar_menu(db_session)

    response = client.get("/api/v1/productos/999999")

    assert response.status_code == 404


# El seed debe poder ejecutarse más de una vez sin duplicar.

def test_seed_idempotente(db_session):
    primero = _sembrar_menu(db_session)
    segundo = sembrar_platos(db_session)
    db_session.commit()

    assert primero["categorias_creadas"] == 4
    assert primero["platos_creados"] == 21
    assert segundo["categorias_creadas"] == 0
    assert segundo["platos_creados"] == 0
    assert segundo["platos_actualizados"] == 21
