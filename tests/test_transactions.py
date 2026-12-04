from decimal import Decimal

from fastapi.testclient import TestClient


def _setup_user_and_category(
    client: TestClient,
    email: str,
    category_name: str = "General",
) -> tuple[dict[str, str], dict]:
    """Registra un usuario, inicia sesión y crea una categoría inicial."""
    reg_res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "PasswordSegura123!"},
    )
    assert reg_res.status_code == 201

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "PasswordSegura123!"},
    )
    assert login_res.status_code == 200
    headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

    cat_res = client.post(
        "/api/v1/categories",
        json={"name": category_name},
        headers=headers,
    )
    assert cat_res.status_code == 201
    return headers, cat_res.json()


def test_1_create_income_transaction(client: TestClient) -> None:
    """1. Registro exitoso de un ingreso con precisión Decimal y zona horaria UTC."""
    headers, cat = _setup_user_and_category(client, "tx1@fintrack.com", "Salario")

    res = client.post(
        "/api/v1/transactions",
        json={
            "amount": "3500.75",
            "type": "income",
            "description": "  Pago de nómina quincenal  ",
            "date": "2026-11-10T09:00:00-05:00",
            "category_id": cat["id"],
        },
        headers=headers,
    )
    assert res.status_code == 201
    data = res.json()
    assert data["id"] == 1
    assert Decimal(str(data["amount"])) == Decimal("3500.75")
    assert data["type"] == "income"
    assert data["description"] == "Pago de nómina quincenal"
    assert data["category_id"] == cat["id"]
    assert data["user_id"] == cat["user_id"]


def test_2_create_expense_transaction(client: TestClient) -> None:
    """2. Registro exitoso de un gasto (con monto numérico y descripción opcional)."""
    headers, cat = _setup_user_and_category(client, "tx2@fintrack.com", "Alimentación")

    res = client.post(
        "/api/v1/transactions",
        json={
            "amount": 85.50,
            "type": "expense",
            "description": "   ",
            "category_id": cat["id"],
        },
        headers=headers,
    )
    assert res.status_code == 201
    data = res.json()
    assert Decimal(str(data["amount"])) == Decimal("85.50")
    assert data["type"] == "expense"
    assert data["description"] is None
    assert data["category_id"] == cat["id"]


def test_3_list_transactions(client: TestClient) -> None:
    """3. Listado de transacciones del usuario autenticado ordenadas por fecha descendente."""
    headers, cat = _setup_user_and_category(client, "tx3@fintrack.com", "Hogar")

    assert client.get("/api/v1/transactions", headers=headers).json() == []

    client.post(
        "/api/v1/transactions",
        json={
            "amount": "100.00",
            "type": "expense",
            "description": "Compra 1",
            "date": "2026-11-01T10:00:00Z",
            "category_id": cat["id"],
        },
        headers=headers,
    )
    client.post(
        "/api/v1/transactions",
        json={
            "amount": "200.00",
            "type": "income",
            "description": "Ingreso 2",
            "date": "2026-11-05T10:00:00Z",
            "category_id": cat["id"],
        },
        headers=headers,
    )

    list_res = client.get("/api/v1/transactions", headers=headers)
    assert list_res.status_code == 200
    items = list_res.json()
    assert len(items) == 2
    assert [item["description"] for item in items] == ["Ingreso 2", "Compra 1"]


def test_4_get_transaction_by_id(client: TestClient) -> None:
    """4. Consulta individual de una transacción por ID (existente e inexistente)."""
    headers, cat = _setup_user_and_category(client, "tx4@fintrack.com", "Transporte")

    created = client.post(
        "/api/v1/transactions",
        json={
            "amount": "45.20",
            "type": "expense",
            "description": "Combustible",
            "category_id": cat["id"],
        },
        headers=headers,
    ).json()

    get_res = client.get(f"/api/v1/transactions/{created['id']}", headers=headers)
    assert get_res.status_code == 200
    assert get_res.json()["id"] == created["id"]
    assert Decimal(str(get_res.json()["amount"])) == Decimal("45.20")

    not_found = client.get("/api/v1/transactions/9999", headers=headers)
    assert not_found.status_code == 404
    assert not_found.json()["detail"] == "Transacción no encontrada"


def test_5_update_transaction(client: TestClient) -> None:
    """5. Actualización de una transacción existente (monto, tipo, descripción y categoría)."""
    headers, cat1 = _setup_user_and_category(client, "tx5@fintrack.com", "Servicios")
    cat2 = client.post(
        "/api/v1/categories",
        json={"name": "Reembolsos"},
        headers=headers,
    ).json()

    tx = client.post(
        "/api/v1/transactions",
        json={
            "amount": "60.00",
            "type": "expense",
            "description": "Factura internet",
            "category_id": cat1["id"],
        },
        headers=headers,
    ).json()

    upd_res = client.put(
        f"/api/v1/transactions/{tx['id']}",
        json={
            "amount": "75.99",
            "type": "income",
            "description": "Reembolso internet",
            "category_id": cat2["id"],
        },
        headers=headers,
    )
    assert upd_res.status_code == 200
    updated = upd_res.json()
    assert Decimal(str(updated["amount"])) == Decimal("75.99")
    assert updated["type"] == "income"
    assert updated["description"] == "Reembolso internet"
    assert updated["category_id"] == cat2["id"]


def test_6_delete_transaction(client: TestClient) -> None:
    """6. Eliminación correcta de una transacción."""
    headers, cat = _setup_user_and_category(client, "tx6@fintrack.com", "Ocio")

    tx = client.post(
        "/api/v1/transactions",
        json={
            "amount": "30.00",
            "type": "expense",
            "description": "Cine",
            "category_id": cat["id"],
        },
        headers=headers,
    ).json()

    del_res = client.delete(f"/api/v1/transactions/{tx['id']}", headers=headers)
    assert del_res.status_code == 204

    check_res = client.get(f"/api/v1/transactions/{tx['id']}", headers=headers)
    assert check_res.status_code == 404


def test_7_invalid_amounts_and_payload(client: TestClient) -> None:
    """7. Rechazo de montos inválidos (<=0, >2 decimales, >12 dígitos o user_id inyectado)."""
    headers, cat = _setup_user_and_category(client, "tx7@fintrack.com", "Varios")

    for bad_amount in ["0", "0.00", "-15.50", "10.123", "99999999999.99", "no_num"]:
        res = client.post(
            "/api/v1/transactions",
            json={
                "amount": bad_amount,
                "type": "expense",
                "category_id": cat["id"],
            },
            headers=headers,
        )
        assert res.status_code == 422

    # Inyección de user_id prohibida (extra='forbid')
    res_injected = client.post(
        "/api/v1/transactions",
        json={
            "amount": "50.00",
            "type": "expense",
            "category_id": cat["id"],
            "user_id": 999,
        },
        headers=headers,
    )
    assert res_injected.status_code == 422


def test_8_invalid_transaction_type(client: TestClient) -> None:
    """8. Rechazo de tipos de transacción distintos de 'income' o 'expense'."""
    headers, cat = _setup_user_and_category(client, "tx8@fintrack.com", "Banco")

    res = client.post(
        "/api/v1/transactions",
        json={
            "amount": "100.00",
            "type": "transfer",
            "category_id": cat["id"],
        },
        headers=headers,
    )
    assert res.status_code == 422


def test_9_nonexistent_category(client: TestClient) -> None:
    """9. Rechazo con HTTP 404 cuando la categoría indicada no existe."""
    headers, cat = _setup_user_and_category(client, "tx9@fintrack.com", "Salud")

    res_create = client.post(
        "/api/v1/transactions",
        json={
            "amount": "120.00",
            "type": "expense",
            "category_id": 9999,
        },
        headers=headers,
    )
    assert res_create.status_code == 404
    assert res_create.json()["detail"] == "Categoría no encontrada"

    tx = client.post(
        "/api/v1/transactions",
        json={
            "amount": "120.00",
            "type": "expense",
            "category_id": cat["id"],
        },
        headers=headers,
    ).json()

    res_update = client.put(
        f"/api/v1/transactions/{tx['id']}",
        json={"category_id": 9999},
        headers=headers,
    )
    assert res_update.status_code == 404


def test_10_other_user_category_rejected(client: TestClient) -> None:
    """10. Un usuario no puede registrar ni actualizar transacciones usando una categoría ajena."""
    headers_u1, cat_u1 = _setup_user_and_category(client, "tx10_u1@fintrack.com", "Privada U1")
    headers_u2, cat_u2 = _setup_user_and_category(client, "tx10_u2@fintrack.com", "Propia U2")

    # U2 intenta crear transacción usando category_id de U1
    res_create = client.post(
        "/api/v1/transactions",
        json={
            "amount": "250.00",
            "type": "income",
            "category_id": cat_u1["id"],
        },
        headers=headers_u2,
    )
    assert res_create.status_code == 404

    # U2 crea transacción válida con su categoría y luego intenta reasignarla a la categoría de U1
    tx_u2 = client.post(
        "/api/v1/transactions",
        json={
            "amount": "250.00",
            "type": "income",
            "category_id": cat_u2["id"],
        },
        headers=headers_u2,
    ).json()

    res_update = client.put(
        f"/api/v1/transactions/{tx_u2['id']}",
        json={"category_id": cat_u1["id"]},
        headers=headers_u2,
    )
    assert res_update.status_code == 404


def test_11_unauthenticated_access(client: TestClient) -> None:
    """11. Todas las rutas de transacciones requieren autenticación JWT (HTTP 401)."""
    assert (
        client.post(
            "/api/v1/transactions",
            json={"amount": "10.00", "type": "expense", "category_id": 1},
        ).status_code
        == 401
    )
    assert client.get("/api/v1/transactions").status_code == 401
    assert client.get("/api/v1/transactions/1").status_code == 401
    assert client.put("/api/v1/transactions/1", json={"amount": "20.00"}).status_code == 401
    assert client.delete("/api/v1/transactions/1").status_code == 401


def test_12_user_transaction_isolation(client: TestClient) -> None:
    """12. Aislamiento total de transacciones entre usuarios distintos."""
    headers_owner, cat_owner = _setup_user_and_category(client, "tx12_owner@fintrack.com", "Ahorro")
    headers_other, _ = _setup_user_and_category(client, "tx12_other@fintrack.com", "Gastos")

    tx_owner = client.post(
        "/api/v1/transactions",
        json={
            "amount": "500.00",
            "type": "income",
            "description": "Secreto",
            "category_id": cat_owner["id"],
        },
        headers=headers_owner,
    ).json()
    tx_id = tx_owner["id"]

    # El otro usuario no ve la transacción en su listado
    assert client.get("/api/v1/transactions", headers=headers_other).json() == []

    # El otro usuario recibe 404 al intentar consultar, actualizar o eliminar por ID
    assert client.get(f"/api/v1/transactions/{tx_id}", headers=headers_other).status_code == 404
    assert (
        client.put(
            f"/api/v1/transactions/{tx_id}",
            json={"amount": "1.00"},
            headers=headers_other,
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/transactions/{tx_id}", headers=headers_other).status_code == 404

    # Verificar que la transacción original del propietario permanece intacta
    check = client.get(f"/api/v1/transactions/{tx_id}", headers=headers_owner)
    assert check.status_code == 200
    assert Decimal(str(check.json()["amount"])) == Decimal("500.00")


def test_13_filters_by_type_category_and_date_range(client: TestClient) -> None:
    """13. Filtrado combinado e individual por tipo, categoría y rango de fechas."""
    headers, cat_salary = _setup_user_and_category(client, "tx13@fintrack.com", "Salario")
    cat_food = client.post(
        "/api/v1/categories",
        json={"name": "Comida"},
        headers=headers,
    ).json()

    client.post(
        "/api/v1/transactions",
        json={
            "amount": "2000.00",
            "type": "income",
            "description": "Sueldo Octubre",
            "date": "2026-10-15T12:00:00Z",
            "category_id": cat_salary["id"],
        },
        headers=headers,
    )
    client.post(
        "/api/v1/transactions",
        json={
            "amount": "50.00",
            "type": "expense",
            "description": "Mercado Octubre",
            "date": "2026-10-20T12:00:00Z",
            "category_id": cat_food["id"],
        },
        headers=headers,
    )
    client.post(
        "/api/v1/transactions",
        json={
            "amount": "80.00",
            "type": "expense",
            "description": "Restaurante Noviembre",
            "date": "2026-11-05T12:00:00Z",
            "category_id": cat_food["id"],
        },
        headers=headers,
    )

    # Filtro por tipo
    incomes = client.get("/api/v1/transactions?type=income", headers=headers).json()
    assert len(incomes) == 1
    assert incomes[0]["description"] == "Sueldo Octubre"

    expenses = client.get("/api/v1/transactions?type=expense", headers=headers).json()
    assert len(expenses) == 2

    # Filtro por categoría
    food_txs = client.get(
        f"/api/v1/transactions?category_id={cat_food['id']}",
        headers=headers,
    ).json()
    assert len(food_txs) == 2

    # Filtro por rango de fechas (solo octubre)
    oct_txs = client.get(
        "/api/v1/transactions?start_date=2026-10-01T00:00:00Z&end_date=2026-10-31T23:59:59Z",
        headers=headers,
    ).json()
    assert len(oct_txs) == 2

    # Filtro combinado (gastos de comida en noviembre)
    nov_food = client.get(
        f"/api/v1/transactions?type=expense&category_id={cat_food['id']}&start_date=2026-11-01T00:00:00Z",
        headers=headers,
    ).json()
    assert len(nov_food) == 1
    assert nov_food[0]["description"] == "Restaurante Noviembre"

    # Rango de fechas inválido (start_date > end_date) devuelve HTTP 422
    bad_range = client.get(
        "/api/v1/transactions?start_date=2026-12-01T00:00:00Z&end_date=2026-11-01T00:00:00Z",
        headers=headers,
    )
    assert bad_range.status_code == 422
