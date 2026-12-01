from decimal import Decimal

from app.core.security import hash_password
from app.domain.enums.pedidos import (
    EstadoPedidoNombre,
    MetodoPagoPedido,
    ModalidadPedidoNombre,
)
from app.domain.enums.user_role import UserRole
from app.models.catalogos import (
    Estado_Pedido,
    MetodoPago,
    TipoPlato,
    modalidadPedido,
)
from app.models.mesa import Mesa
from app.models.plato import Plato
from app.models.user import User


MESERO_PASSWORD = "Mesero123456"


def _registrar_cliente(client) -> tuple[str, int]:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "primerNombre": "Cliente",
            "primerApellido": "Pedidos",
            "email": "cliente.tests@example.com",
            "telefono": "+573001112233",
            "direccion": "Cali",
            "password": "Cliente123",
        },
    )
    assert response.status_code == 201, response.text
    data = response.json()
    return data["access_token"], data["user"]["id"]


def _login(client, email: str, password: str = MESERO_PASSWORD) -> str:
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def _sembrar_catalogos(db) -> dict:
    for estado in EstadoPedidoNombre:
        db.add(Estado_Pedido(nombre_estado=estado.value))

    for modalidad in ModalidadPedidoNombre:
        db.add(modalidadPedido(nombre_modalidad=modalidad.value))

    for metodo in MetodoPagoPedido:
        db.add(MetodoPago(metodo=metodo.value))

    tipo = TipoPlato(nombre_tipo="Plato fuerte")
    db.add(tipo)
    db.flush()

    plato_disponible = Plato(
        nombre="Bandeja Paisa",
        descripcion="Plato de prueba",
        precio=Decimal("28000.00"),
        disponible=True,
        Tipo_Plato_idTipo_Plato=tipo.idTipo_Plato,
    )
    plato_agotado = Plato(
        nombre="Plato agotado",
        descripcion="Plato de prueba",
        precio=Decimal("10000.00"),
        disponible=False,
        Tipo_Plato_idTipo_Plato=tipo.idTipo_Plato,
    )
    db.add_all([plato_disponible, plato_agotado])

    meseros = []

    for numero in (1, 2):
        mesero = User(
            first_name="Mesero",
            last_name=str(numero),
            email=f"mesero{numero}@example.com",
            phone=f"300000010{numero}",
            password_hash=hash_password(MESERO_PASSWORD, minimum_length=6),
            role=UserRole.MESERO,
            is_active=True,
        )
        db.add(mesero)
        meseros.append(mesero)

    db.flush()

    mesa_libre = Mesa(
        capacidad=4,
        numero_mesa="1",
        mesero_id_mesero=meseros[0].id,
        estado="libre",
    )
    mesa_ocupada = Mesa(
        capacidad=4,
        numero_mesa="2",
        mesero_id_mesero=meseros[1].id,
        estado="ocupado",
    )
    db.add_all([mesa_libre, mesa_ocupada])
    db.commit()

    return {
        "plato_disponible": plato_disponible,
        "plato_agotado": plato_agotado,
        "meseros": meseros,
        "mesa_libre": mesa_libre,
        "mesa_ocupada": mesa_ocupada,
    }


def _payload_local(
    id_plato: int,
    modalidad: str = "Mesa",
    id_mesa: int | None = None,
) -> dict:
    payload = {
        "modalidad": modalidad,
        "metodo_pago": "Efectivo",
        "id_plato": id_plato,
        "cantidad": 2,
        "observaciones": "Sin cebolla",
    }

    if id_mesa is not None:
        payload["id_mesa"] = id_mesa

    return payload


def _payload_domicilio(
    id_plato: int,
    direccion: str = "Calle 10 #5-20",
) -> dict:
    return {
        "metodo_pago": "Efectivo",
        "direccion_entrega": direccion,
        "id_plato": id_plato,
        "cantidad": 2,
        "observaciones": "Sin cebolla",
    }


def test_mesero_crea_pedido_en_mesa(client, db_session):
    datos = _sembrar_catalogos(db_session)
    token = _login(client, datos["meseros"][0].email)

    response = client.post(
        "/api/v1/pedidos/local",
        headers={"Authorization": f"Bearer {token}"},
        json=_payload_local(
            datos["plato_disponible"].idPlato,
            id_mesa=datos["mesa_libre"].id_mesa,
        ),
    )

    assert response.status_code == 201, response.text
    pedido = response.json()

    assert pedido["id_mesero"] == datos["meseros"][0].id
    assert pedido["id_usuario"] is None
    assert pedido["id_mesa"] == datos["mesa_libre"].id_mesa
    assert pedido["modalidad"] == "Mesa"
    assert pedido["id_plato"] == datos["plato_disponible"].idPlato
    assert pedido["cantidad"] == 2
    assert pedido["metodo_pago"] == "Efectivo"
    assert pedido["precio_unitario"] == 28000.0
    assert pedido["subtotal"] == 56000.0
    assert pedido["total"] == 56000.0

    db_session.expire_all()
    mesa = db_session.get(Mesa, datos["mesa_libre"].id_mesa)
    assert mesa.estado == "ocupado"


def test_mesero_crea_pedido_para_llevar(client, db_session):
    datos = _sembrar_catalogos(db_session)
    token = _login(client, datos["meseros"][0].email)

    response = client.post(
        "/api/v1/pedidos/local",
        headers={"Authorization": f"Bearer {token}"},
        json=_payload_local(
            datos["plato_disponible"].idPlato,
            modalidad="Para llevar",
        ),
    )

    assert response.status_code == 201, response.text
    pedido = response.json()

    assert pedido["id_mesero"] == datos["meseros"][0].id
    assert pedido["id_usuario"] is None
    assert pedido["id_mesa"] is None
    assert pedido["modalidad"] == "Para llevar"

    db_session.expire_all()
    mesa = db_session.get(Mesa, datos["mesa_libre"].id_mesa)
    assert mesa.estado == "libre"


def test_pedido_local_de_mesa_requiere_id_mesa(client, db_session):
    datos = _sembrar_catalogos(db_session)
    token = _login(client, datos["meseros"][0].email)

    response = client.post(
        "/api/v1/pedidos/local",
        headers={"Authorization": f"Bearer {token}"},
        json=_payload_local(datos["plato_disponible"].idPlato),
    )

    assert response.status_code == 422


def test_pedido_local_mesa_inexistente(client, db_session):
    datos = _sembrar_catalogos(db_session)
    token = _login(client, datos["meseros"][0].email)

    response = client.post(
        "/api/v1/pedidos/local",
        headers={"Authorization": f"Bearer {token}"},
        json=_payload_local(
            datos["plato_disponible"].idPlato,
            id_mesa=9999,
        ),
    )

    assert response.status_code == 404


def test_pedido_local_mesa_ocupada(client, db_session):
    datos = _sembrar_catalogos(db_session)
    token = _login(client, datos["meseros"][0].email)

    response = client.post(
        "/api/v1/pedidos/local",
        headers={"Authorization": f"Bearer {token}"},
        json=_payload_local(
            datos["plato_disponible"].idPlato,
            id_mesa=datos["mesa_ocupada"].id_mesa,
        ),
    )

    assert response.status_code == 409


def test_pedido_local_rechaza_domicilio(client, db_session):
    datos = _sembrar_catalogos(db_session)
    token = _login(client, datos["meseros"][0].email)

    response = client.post(
        "/api/v1/pedidos/local",
        headers={"Authorization": f"Bearer {token}"},
        json=_payload_local(
            datos["plato_disponible"].idPlato,
            modalidad="Domicilio",
            id_mesa=datos["mesa_libre"].id_mesa,
        ),
    )

    assert response.status_code == 422


def test_pedido_local_con_plato_agotado(client, db_session):
    datos = _sembrar_catalogos(db_session)
    token = _login(client, datos["meseros"][0].email)

    response = client.post(
        "/api/v1/pedidos/local",
        headers={"Authorization": f"Bearer {token}"},
        json=_payload_local(
            datos["plato_agotado"].idPlato,
            modalidad="Para llevar",
        ),
    )

    assert response.status_code == 409


def test_cliente_no_puede_crear_pedido_local(client, db_session):
    token, _ = _registrar_cliente(client)
    datos = _sembrar_catalogos(db_session)

    response = client.post(
        "/api/v1/pedidos/local",
        headers={"Authorization": f"Bearer {token}"},
        json=_payload_local(
            datos["plato_disponible"].idPlato,
            id_mesa=datos["mesa_libre"].id_mesa,
        ),
    )

    assert response.status_code == 403


def test_mesero_no_puede_crear_pedido_domicilio(client, db_session):
    datos = _sembrar_catalogos(db_session)
    token = _login(client, datos["meseros"][0].email)

    response = client.post(
        "/api/v1/pedidos/domicilio",
        headers={"Authorization": f"Bearer {token}"},
        json=_payload_domicilio(datos["plato_disponible"].idPlato),
    )

    assert response.status_code == 403


def test_cliente_crea_pedido_domicilio(client, db_session):
    token, user_id = _registrar_cliente(client)
    datos = _sembrar_catalogos(db_session)

    response = client.post(
        "/api/v1/pedidos/domicilio",
        headers={"Authorization": f"Bearer {token}"},
        json=_payload_domicilio(datos["plato_disponible"].idPlato),
    )

    assert response.status_code == 201, response.text
    pedido = response.json()

    assert pedido["id_usuario"] == user_id
    assert pedido["id_mesero"] is None
    assert pedido["id_mesa"] is None
    assert pedido["modalidad"] == "Domicilio"
    assert pedido["direccion_entrega"] == "Calle 10 #5-20"
    assert pedido["id_plato"] == datos["plato_disponible"].idPlato
    assert pedido["total"] == 56000.0


def test_pedido_domicilio_requiere_direccion(client, db_session):
    token, _ = _registrar_cliente(client)
    datos = _sembrar_catalogos(db_session)

    response = client.post(
        "/api/v1/pedidos/domicilio",
        headers={"Authorization": f"Bearer {token}"},
        json=_payload_domicilio(
            datos["plato_disponible"].idPlato,
            direccion="   ",
        ),
    )

    assert response.status_code == 422


def test_pedido_domicilio_requiere_token(client, db_session):
    datos = _sembrar_catalogos(db_session)

    response = client.post(
        "/api/v1/pedidos/domicilio",
        json=_payload_domicilio(datos["plato_disponible"].idPlato),
    )

    assert response.status_code == 401


def test_mesero_ve_pedidos_que_creo(client, db_session):
    datos = _sembrar_catalogos(db_session)
    token = _login(client, datos["meseros"][0].email)

    client.post(
        "/api/v1/pedidos/local",
        headers={"Authorization": f"Bearer {token}"},
        json=_payload_local(
            datos["plato_disponible"].idPlato,
            modalidad="Para llevar",
        ),
    )

    response = client.get(
        "/api/v1/pedidos",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200, response.text
    pedidos = response.json()
    assert len(pedidos) == 1
    assert pedidos[0]["id_mesero"] == datos["meseros"][0].id


def test_endpoint_anterior_de_pedidos_ya_no_crea(client, db_session):
    datos = _sembrar_catalogos(db_session)
    token = _login(client, datos["meseros"][0].email)

    response = client.post(
        "/api/v1/pedidos",
        headers={"Authorization": f"Bearer {token}"},
        json=_payload_local(
            datos["plato_disponible"].idPlato,
            modalidad="Para llevar",
        ),
    )

    assert response.status_code == 405


def test_pedidos_listos_respeta_el_rol_y_el_mesero(client, db_session):
    datos = _sembrar_catalogos(db_session)

    personal = [
        User(
            first_name="Personal",
            last_name=role.value,
            email=f"{role.value.lower()}@example.com",
            password_hash=hash_password(MESERO_PASSWORD),
            role=role,
            is_active=True,
        )
        for role in (UserRole.COCINERO, UserRole.CAJERO)
    ]
    db_session.add_all(personal)
    db_session.commit()

    cocina, caja = [
        {"Authorization": f"Bearer {_login(client, user.email)}"}
        for user in personal
    ]
    meseros = [
        {"Authorization": f"Bearer {_login(client, user.email)}"}
        for user in datos["meseros"]
    ]
    ids = []
    for headers in meseros:
        response = client.post(
            "/api/v1/pedidos/local",
            headers=headers,
            json=_payload_local(datos["plato_disponible"].idPlato, modalidad="Para llevar"),
        )
        assert response.status_code == 201, response.text
        ids.append(response.json()["id_pedido"])

    for pedido_id in ids:
        for estado in ("En preparación", "Listo"):
            response = client.patch(
                f"/api/v1/pedidos/{pedido_id}/status", headers=cocina, json={"estado": estado}
            )
            assert response.status_code == 200, response.text

    path = "/api/v1/pedidos/listos"
    for headers, expected in zip([*meseros, caja], [{ids[0]}, {ids[1]}, set(ids)]):
        response = client.get(path, headers=headers)
        assert response.status_code == 200, response.text
        assert {pedido["id_pedido"] for pedido in response.json()} == expected

    assert client.get(path, headers=cocina).status_code == 403
