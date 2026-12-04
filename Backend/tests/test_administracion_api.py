from datetime import datetime
from decimal import Decimal

from app.core.horario import ZONA_RESTAURANTE
from app.core.security import hash_password
from app.domain.enums.user_role import UserRole
from app.models.inventario import Insumo, Inventario
from app.models.user import User
from tests.test_pedidos_api import MESERO_PASSWORD, _login, _payload_local, _sembrar_catalogos


def _sembrar_cuenta(db, role):
    account = User(
        first_name=role.value,
        last_name="Prueba",
        email=f"{role.value.lower()}@example.com",
        password_hash=hash_password(MESERO_PASSWORD),
        role=role,
        is_active=True,
    )
    db.add(account)
    db.commit()
    return account


def _headers(client, account):
    return {"Authorization": f"Bearer {_login(client, account.email)}"}


def test_ep05_dashboard_reportes_y_alertas(client, db_session):
    datos = _sembrar_catalogos(db_session)
    admin = _sembrar_cuenta(db_session, UserRole.ADMIN)
    cocina = _sembrar_cuenta(db_session, UserRole.COCINERO)
    caja = _sembrar_cuenta(db_session, UserRole.CAJERO)
    inventario = Inventario(idAdministrador=admin.id, insumos=[
        Insumo(nombre="Arroz", unidadMedida="kg", stockActual=1, stockMinimo=2),
    ])
    db_session.add(inventario)
    db_session.commit()

    admin_headers = _headers(client, admin)
    mesero_headers = _headers(client, datos["meseros"][0])
    cocina_headers = _headers(client, cocina)
    caja_headers = _headers(client, caja)

    def get(path, headers=admin_headers):
        return client.get(f"/api/v1/admin{path}", headers=headers)

    assert get("/dashboard", mesero_headers).status_code == 403
    assert get("/reportes/ventas", caja_headers).status_code == 403

    response = client.post("/api/v1/pedidos/local", headers=mesero_headers, json=_payload_local(
        datos["plato_disponible"].idPlato, modalidad="Para llevar"
    ))
    assert response.status_code == 201, response.text
    path = f"/api/v1/pedidos/{response.json()['id_pedido']}"
    for estado in ("En preparación", "Listo"):
        update = client.patch(f"{path}/status", headers=cocina_headers, json={"estado": estado})
        assert update.status_code == 200, update.text
    pago = client.post(f"{path}/pagar", headers=caja_headers, json={"metodo_pago": "Efectivo"})
    assert pago.status_code == 200, pago.text

    response = get("/dashboard")
    assert response.status_code == 200, response.text
    tablero = response.json()
    assert tablero["pedidos_activos"] == 1
    assert tablero["reservas_del_dia"] == 0
    assert tablero["ventas"]["cantidad"] == 1
    assert Decimal(tablero["ventas"]["total"]) == Decimal("56000")
    assert [item["nombre"] for item in tablero["alertas_stock"]] == ["Arroz"]

    reporte = get(f"/reportes/ventas?fecha={tablero['fecha']}").json()
    assert reporte["dia"] == tablero["ventas"]
    assert reporte["mes"] == tablero["ventas"]
    assert sorted(acceso["correo"] for acceso in get("/auditoria/accesos").json()) == sorted(
        (admin.email, cocina.email, caja.email, datos["meseros"][0].email)
    )


def test_ep05_catalogo_menu_y_pagos_se_reflejan_en_customer(client, db_session):
    datos = _sembrar_catalogos(db_session)
    admin_headers = _headers(client, _sembrar_cuenta(db_session, UserRole.ADMIN))
    mesero_headers = _headers(client, datos["meseros"][0])
    assert client.post("/api/v1/productos", headers=mesero_headers, json={
        "nombre": "Sin permiso", "precio": 10, "id_categoria": 1,
    }).status_code == 403
    categoria = client.post("/api/v1/categorias", headers=admin_headers, json={"nombre": "Menú de Cali"})
    assert categoria.status_code == 201, categoria.text
    nuevo = client.post("/api/v1/productos", headers=admin_headers, json={
        "nombre": "Plato de hoy", "precio": "15500.50", "id_categoria": categoria.json()["id"],
        "tiempo": "15 min", "calorias": 400,
    })
    assert nuevo.status_code == 201, nuevo.text
    product = nuevo.json()
    filtrados = client.get("/api/v1/productos", params={"categoria": product["categoria"]}).json()
    assert [item["id"] for item in filtrados] == [product["id"]]

    dia = datetime.now(ZONA_RESTAURANTE).date()
    menu = client.put(f"/api/v1/admin/menu-diario/{dia}", headers=admin_headers, json={"productos": [product["id"]]})
    assert menu.status_code == 200, menu.text
    publico = client.get("/api/v1/productos?menu_del_dia=true").json()
    assert [item["id"] for item in publico] == [product["id"]]

    producto = f"/api/v1/productos/{product['id']}"
    assert client.delete(producto, headers=admin_headers).status_code == 200
    assert client.get(producto).json()["disponible"] is False
    assert client.get("/api/v1/productos?menu_del_dia=true&solo_disponibles=true").json() == []

    metodo = client.post("/api/v1/admin/metodos-pago", headers=admin_headers, json={"nombre": "Tarjeta"})
    assert metodo.status_code == 201, metodo.text
    assert "Tarjeta" in {item["nombre"] for item in client.get("/api/v1/metodos-pago").json()}
    payload = _payload_local(datos["plato_disponible"].idPlato, modalidad="Para llevar")
    payload["metodo_pago"] = "Tarjeta"
    assert client.post("/api/v1/pedidos/local", headers=mesero_headers, json=payload).status_code == 201
    assert client.patch(
        f"/api/v1/admin/metodos-pago/{metodo.json()['id']}", headers=admin_headers, json={"activo": False}
    ).status_code == 200
    assert "Tarjeta" not in {item["nombre"] for item in client.get("/api/v1/metodos-pago").json()}
    assert client.post("/api/v1/pedidos/local", headers=mesero_headers, json=payload).status_code == 422


def test_ep05_editar_desactivar_y_reactivar_usuario_revoca_sesion(client, db_session):
    admin = _sembrar_cuenta(db_session, UserRole.ADMIN)
    mesero = _sembrar_cuenta(db_session, UserRole.MESERO)
    headers = _headers(client, admin)
    mesero_headers = _headers(client, mesero)
    path = f"/api/v1/auth/users/{mesero.id}"
    response = client.put(path, headers=headers, json={"first_name": "Nombre actualizado"})
    assert response.status_code == 200, response.text
    assert response.json()["first_name"] == "Nombre actualizado"
    assert client.delete(f"/api/v1/auth/users/{admin.id}", headers=headers).status_code == 403
    assert client.delete(path, headers=mesero_headers).status_code == 403
    assert client.delete(path, headers=headers).status_code == 204
    assert client.get("/api/v1/auth/me", headers=mesero_headers).status_code == 401
    assert client.patch(f"{path}/activar", headers=headers).json()["is_active"] is True
    assert client.get("/api/v1/auth/me", headers=mesero_headers).status_code == 401


def test_ep06_caja_cobra_entregado_y_bloquea_ventas_tras_cerrar(client, db_session):
    datos = _sembrar_catalogos(db_session)
    admin_headers = _headers(client, _sembrar_cuenta(db_session, UserRole.ADMIN))
    cocina_headers = _headers(client, _sembrar_cuenta(db_session, UserRole.COCINERO))
    caja_headers = _headers(client, _sembrar_cuenta(db_session, UserRole.CAJERO))
    mesero_headers = _headers(client, datos["meseros"][0])
    payload = _payload_local(datos["plato_disponible"].idPlato, modalidad="Para llevar")

    def preparar():
        response = client.post("/api/v1/pedidos/local", headers=mesero_headers, json=payload)
        assert response.status_code == 201, response.text
        id_pedido = response.json()["id_pedido"]
        path = f"/api/v1/pedidos/{id_pedido}"
        for estado in ("En preparación", "Listo"):
            estado_response = client.patch(f"{path}/status", headers=cocina_headers, json={"estado": estado})
            assert estado_response.status_code == 200, estado_response.text
        return id_pedido, path

    id_pedido, path = preparar()
    assert client.patch(f"{path}/status", headers=admin_headers, json={"estado": "Pagado"}).status_code == 403
    entrega = client.patch(f"{path}/status", headers=admin_headers, json={"estado": "Entregado"})
    assert entrega.status_code == 200, entrega.text
    assert client.get("/api/v1/pedidos", headers=cocina_headers).json() == []
    assert [item["id_pedido"] for item in client.get("/api/v1/pedidos/listos", headers=caja_headers).json()] == [id_pedido]
    pago = client.post(f"{path}/pagar", headers=caja_headers, json={"metodo_pago": "Nequi"})
    assert pago.status_code == 200, pago.text
    assert pago.json()["estado"] == "Pagado"
    assert client.get("/api/v1/pedidos/listos", headers=caja_headers).json() == []

    _, siguiente = preparar()
    assert client.post("/api/v1/caja/cierre", headers=admin_headers).status_code == 403
    cierre = client.post("/api/v1/caja/cierre", headers=caja_headers)
    assert cierre.status_code == 200, cierre.text
    assert cierre.json()["cerrada_en"]
    assert cierre.json()["ventas"]["cantidad"] == 1
    assert client.post(f"{siguiente}/pagar", headers=caja_headers, json={"metodo_pago": "Nequi"}).status_code == 409
    assert client.get("/api/v1/caja/reporte", headers=caja_headers).json() == cierre.json()


def test_menu_publico_solo_muestra_seleccion_activa_y_permite_vaciarla(client, db_session):
    datos = _sembrar_catalogos(db_session)
    admin = _headers(client, _sembrar_cuenta(db_session, UserRole.ADMIN))
    plato = datos["plato_disponible"].idPlato
    date = datetime.now(ZONA_RESTAURANTE).date()
    path = f"/api/v1/admin/menu-diario/{date}"
    public = "/api/v1/productos?menu_del_dia=true"

    assert client.get(public).json() == []
    add = {"producto": plato, "incluir": True}
    assert client.patch(path, headers=admin, json=add).json()["productos"] == [plato]
    assert client.patch(path, headers=admin, json=add).json()["productos"] == [plato]
    assert [item["id"] for item in client.get(public).json()] == [plato]

    bulk = "/api/v1/productos/inactivar"
    assert client.patch(bulk, headers=admin, json={"productos": [plato, 99999]}).status_code == 404
    assert [item["id"] for item in client.get(public).json()] == [plato]
    assert client.patch(bulk, headers=admin, json={"productos": [plato]}).json() == {
        "inactivados": [plato]
    }
    assert client.get(public).json() == []
    assert client.put(path, headers=admin, json={"productos": [plato]}).status_code == 409
    assert client.patch(path, headers=admin, json={"producto": plato, "incluir": False}).status_code == 200
    assert client.get(path, headers=admin).json()["productos"] == []


def test_solo_superadmin_reasigna_roles_a_personal(client, db_session):
    super_admin = _sembrar_cuenta(db_session, UserRole.SUPER_ADMIN)
    admin = _sembrar_cuenta(db_session, UserRole.ADMIN)
    staff = _sembrar_cuenta(db_session, UserRole.MESERO)
    customer = _sembrar_cuenta(db_session, UserRole.CLIENTE)
    auth = _headers(client, super_admin)
    staff_session = _headers(client, staff)
    path = f"/api/v1/auth/users/{staff.id}/role"

    assert customer.email not in {item["email"] for item in client.get("/api/v1/auth/users", headers=auth).json()}
    assert client.patch(path, headers=_headers(client, admin), json={"role": "COCINERO"}).status_code == 403
    assert client.patch(f"/api/v1/auth/users/{customer.id}/role", headers=auth, json={"role": "CAJERO"}).status_code == 403
    assert client.patch(path, headers=auth, json={"role": "SUPER_ADMIN"}).status_code == 422
    change = client.patch(path, headers=auth, json={"role": "COCINERO"})
    assert change.status_code == 200, change.text
    assert change.json()["role"] == "COCINERO"
    assert client.get("/api/v1/auth/me", headers=staff_session).status_code == 401


def test_inventario_archivado_y_ajuste_a_cero(client, db_session):
    admin = _sembrar_cuenta(db_session, UserRole.ADMIN)
    inventory = Inventario(idAdministrador=admin.id, insumos=[
        Insumo(nombre="Arroz", unidadMedida="kg", stockActual=3, stockMinimo=2),
    ])
    db_session.add(inventory)
    db_session.commit()
    auth = _headers(client, admin)

    stock = "/api/v1/inventario/insumos"
    item = client.get(stock, headers=auth).json()[0]
    item_id = item["idInsumo"]
    base = f"{stock}/{item_id}"
    adjustment = client.post("/api/v1/inventario/movimientos", headers=auth, json={
        "idInsumo": item_id, "tipoMovimiento": "Ajuste", "cantidad": 0,
    })
    assert adjustment.status_code == 201, adjustment.text
    assert Decimal(client.get(base, headers=auth).json()["stockActual"]) == 0
    assert client.delete(base, headers=auth).status_code == 200
    assert client.get(stock, headers=auth).json() == []
    archived = client.get(stock, params={"incluir_inactivos": "true"}, headers=auth).json()
    assert len(archived) == 1 and archived[0]["activo"] is False
    assert client.patch(f"{base}/activar", headers=auth).json()["activo"] is True
