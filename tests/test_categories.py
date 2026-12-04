from datetime import datetime, timezone
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.transaction import Transaction, TransactionType


def _register_and_get_headers(
    client: TestClient,
    email: str,
    password: str = "PasswordSegura123!",
) -> dict[str, str]:
    """Registra un usuario, inicia sesión y devuelve el encabezado Authorization Bearer."""
    reg_res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password},
    )
    assert reg_res.status_code == 201

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_1_create_category_success(client: TestClient) -> None:
    """1. Creación correcta de categorías (de ingresos y gastos) vinculadas al usuario autenticado."""
    headers = _register_and_get_headers(client, "cat1@fintrack.com")

    res_income = client.post(
        "/api/v1/categories",
        json={"name": "  Salario Mensual  "},
        headers=headers,
    )
    assert res_income.status_code == 201
    data_income = res_income.json()
    assert data_income["id"] == 1
    assert data_income["name"] == "Salario Mensual"
    assert data_income["user_id"] == 1

    res_expense = client.post(
        "/api/v1/categories",
        json={"name": "Alimentación"},
        headers=headers,
    )
    assert res_expense.status_code == 201
    data_expense = res_expense.json()
    assert data_expense["id"] == 2
    assert data_expense["name"] == "Alimentación"
    assert data_expense["user_id"] == 1


def test_2_list_categories(client: TestClient) -> None:
    """2. Listado de categorías devuelve únicamente las del usuario autenticado."""
    headers = _register_and_get_headers(client, "cat2@fintrack.com")

    # Lista vacía inicialmente
    empty_res = client.get("/api/v1/categories", headers=headers)
    assert empty_res.status_code == 200
    assert empty_res.json() == []

    client.post("/api/v1/categories", json={"name": "Inversiones"}, headers=headers)
    client.post("/api/v1/categories", json={"name": "Transporte"}, headers=headers)

    list_res = client.get("/api/v1/categories", headers=headers)
    assert list_res.status_code == 200
    items = list_res.json()
    assert len(items) == 2
    assert [item["name"] for item in items] == ["Inversiones", "Transporte"]


def test_3_get_category_by_id(client: TestClient) -> None:
    """3. Consulta de una categoría por ID (existente e inexistente)."""
    headers = _register_and_get_headers(client, "cat3@fintrack.com")

    created = client.post(
        "/api/v1/categories",
        json={"name": "Servicios Públicos"},
        headers=headers,
    ).json()

    get_res = client.get(f"/api/v1/categories/{created['id']}", headers=headers)
    assert get_res.status_code == 200
    assert get_res.json() == created

    not_found_res = client.get("/api/v1/categories/9999", headers=headers)
    assert not_found_res.status_code == 404
    assert not_found_res.json()["detail"] == "Categoría no encontrada"


def test_4_update_category(client: TestClient) -> None:
    """4. Actualización correcta del nombre de una categoría."""
    headers = _register_and_get_headers(client, "cat4@fintrack.com")

    created = client.post(
        "/api/v1/categories",
        json={"name": "Ocio"},
        headers=headers,
    ).json()

    update_res = client.put(
        f"/api/v1/categories/{created['id']}",
        json={"name": "  Entretenimiento y Cultura  "},
        headers=headers,
    )
    assert update_res.status_code == 200
    updated_data = update_res.json()
    assert updated_data["id"] == created["id"]
    assert updated_data["name"] == "Entretenimiento y Cultura"
    assert updated_data["user_id"] == created["user_id"]


def test_5_delete_category(client: TestClient) -> None:
    """5. Eliminación correcta de una categoría sin transacciones asociadas."""
    headers = _register_and_get_headers(client, "cat5@fintrack.com")

    created = client.post(
        "/api/v1/categories",
        json={"name": "Suscripciones"},
        headers=headers,
    ).json()

    del_res = client.delete(f"/api/v1/categories/{created['id']}", headers=headers)
    assert del_res.status_code == 204

    # Verificar que ya no existe
    get_res = client.get(f"/api/v1/categories/{created['id']}", headers=headers)
    assert get_res.status_code == 404


def test_6_duplicate_categories(client: TestClient) -> None:
    """6. Prevención de categorías duplicadas para el mismo usuario (en creación y actualización)."""
    headers_u1 = _register_and_get_headers(client, "u1_dup@fintrack.com")
    headers_u2 = _register_and_get_headers(client, "u2_dup@fintrack.com")

    res1 = client.post(
        "/api/v1/categories",
        json={"name": "Salud"},
        headers=headers_u1,
    )
    assert res1.status_code == 201

    # Duplicado para el mismo usuario (incluso con distinta capitalización/espacios)
    res_dup = client.post(
        "/api/v1/categories",
        json={"name": "  salud  "},
        headers=headers_u1,
    )
    assert res_dup.status_code == 409

    # Otro usuario distinto sí puede crear su propia categoría "Salud"
    res_u2 = client.post(
        "/api/v1/categories",
        json={"name": "Salud"},
        headers=headers_u2,
    )
    assert res_u2.status_code == 201

    # Duplicado al actualizar hacia el nombre de otra categoría existente del mismo usuario
    cat_b = client.post(
        "/api/v1/categories",
        json={"name": "Educación"},
        headers=headers_u1,
    ).json()

    res_upd_dup = client.put(
        f"/api/v1/categories/{cat_b['id']}",
        json={"name": "SALUD"},
        headers=headers_u1,
    )
    assert res_upd_dup.status_code == 409


def test_7_invalid_category_data(client: TestClient) -> None:
    """7. Rechazo de datos inválidos (vacío, solo espacios, >100 chars o user_id inyectado)."""
    headers = _register_and_get_headers(client, "cat7@fintrack.com")

    # Nombre vacío
    res_empty = client.post(
        "/api/v1/categories",
        json={"name": ""},
        headers=headers,
    )
    assert res_empty.status_code == 422

    # Nombre con solo espacios en blanco
    res_spaces = client.post(
        "/api/v1/categories",
        json={"name": "     "},
        headers=headers,
    )
    assert res_spaces.status_code == 422

    # Nombre demasiado largo (>100 caracteres)
    res_long = client.post(
        "/api/v1/categories",
        json={"name": "A" * 101},
        headers=headers,
    )
    assert res_long.status_code == 422

    # Intento de enviar user_id o id en el payload (extra='forbid')
    res_injected = client.post(
        "/api/v1/categories",
        json={"name": "Vivienda", "user_id": 999},
        headers=headers,
    )
    assert res_injected.status_code == 422


def test_8_unauthenticated_access(client: TestClient) -> None:
    """8. Todos los endpoints de categorías rechazan peticiones sin token JWT con HTTP 401."""
    assert client.post("/api/v1/categories", json={"name": "Test"}).status_code == 401
    assert client.get("/api/v1/categories").status_code == 401
    assert client.get("/api/v1/categories/1").status_code == 401
    assert client.put("/api/v1/categories/1", json={"name": "Test"}).status_code == 401
    assert client.delete("/api/v1/categories/1").status_code == 401


def test_9_other_user_category_isolation(client: TestClient) -> None:
    """9. Un usuario no puede consultar, listar, actualizar ni eliminar categorías privadas de otro usuario."""
    headers_owner = _register_and_get_headers(client, "owner@fintrack.com")
    headers_intruder = _register_and_get_headers(client, "intruder@fintrack.com")

    owner_cat = client.post(
        "/api/v1/categories",
        json={"name": "Ahorro Privado"},
        headers=headers_owner,
    ).json()
    cat_id = owner_cat["id"]

    # El intruso no ve la categoría en su listado
    intruder_list = client.get("/api/v1/categories", headers=headers_intruder).json()
    assert intruder_list == []

    # El intruso recibe 404 al intentar consultar, actualizar o eliminar por ID
    assert client.get(f"/api/v1/categories/{cat_id}", headers=headers_intruder).status_code == 404
    assert (
        client.put(
            f"/api/v1/categories/{cat_id}",
            json={"name": "Hackeado"},
            headers=headers_intruder,
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/categories/{cat_id}", headers=headers_intruder).status_code == 404

    # Verificar que la categoría del propietario sigue intacta
    owner_check = client.get(f"/api/v1/categories/{cat_id}", headers=headers_owner)
    assert owner_check.status_code == 200
    assert owner_check.json()["name"] == "Ahorro Privado"


def test_10_cannot_delete_category_with_transactions(
    client: TestClient,
    db_session: Session,
) -> None:
    """10. No se permite eliminar una categoría que tenga transacciones asociadas."""
    headers = _register_and_get_headers(client, "cat10@fintrack.com")

    cat = client.post(
        "/api/v1/categories",
        json={"name": "Nómina"},
        headers=headers,
    ).json()

    # Asociar una transacción en la base de datos de pruebas
    tx = Transaction(
        amount=Decimal("2500.00"),
        type=TransactionType.INCOME,
        description="Pago mensual",
        date=datetime.now(timezone.utc),
        category_id=cat["id"],
        user_id=cat["user_id"],
    )
    db_session.add(tx)
    db_session.commit()

    # Intentar eliminar la categoría con transacción asociada
    del_res = client.delete(f"/api/v1/categories/{cat['id']}", headers=headers)
    assert del_res.status_code == 409
    assert (
        del_res.json()["detail"]
        == "No se puede eliminar la categoría porque tiene transacciones asociadas"
    )

    # Verificar que la categoría sigue existiendo
    check_res = client.get(f"/api/v1/categories/{cat['id']}", headers=headers)
    assert check_res.status_code == 200
