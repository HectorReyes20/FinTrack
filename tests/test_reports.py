from decimal import Decimal

from fastapi.testclient import TestClient


def _register_and_login(
    client: TestClient,
    email: str,
) -> dict[str, str]:
    """Registra un usuario, inicia sesión y devuelve el encabezado Authorization Bearer."""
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
    return {"Authorization": f"Bearer {login_res.json()['access_token']}"}


def _create_category(
    client: TestClient,
    headers: dict[str, str],
    name: str,
) -> int:
    """Crea una categoría para el usuario autenticado y devuelve su ID."""
    res = client.post(
        "/api/v1/categories",
        json={"name": name},
        headers=headers,
    )
    assert res.status_code == 201
    return int(res.json()["id"])


def test_1_empty_summary(client: TestClient) -> None:
    """Prueba 1. Resumen vacío: usuario sin transacciones devuelve 0.00 y lista vacía."""
    headers = _register_and_login(client, "rep1@fintrack.com")

    res = client.get("/api/v1/reports/summary", headers=headers)
    assert res.status_code == 200
    data = res.json()

    assert data["total_income"] is not None
    assert data["total_expense"] is not None
    assert data["balance"] is not None
    assert Decimal(str(data["total_income"])) == Decimal("0.00")
    assert Decimal(str(data["total_expense"])) == Decimal("0.00")
    assert Decimal(str(data["balance"])) == Decimal("0.00")
    assert str(data["total_income"]) == "0.00"
    assert str(data["total_expense"]) == "0.00"
    assert str(data["balance"]) == "0.00"
    assert data["expenses_by_category"] == []
    assert data["incomes_by_category"] == []


def test_2_summary_with_incomes_and_expenses(client: TestClient) -> None:
    """Prueba 2. Resumen con ingresos y gastos, balance y desglose ordenado por categoría."""
    headers = _register_and_login(client, "rep2@fintrack.com")

    cat_salary = _create_category(client, headers, "Salario")
    cat_rent = _create_category(client, headers, "Alquiler")
    cat_food = _create_category(client, headers, "Alimentación")

    # Ingresos: 3000.00 + 500.00 = 3500.00
    client.post(
        "/api/v1/transactions",
        json={"amount": "3000.00", "type": "income", "category_id": cat_salary},
        headers=headers,
    )
    client.post(
        "/api/v1/transactions",
        json={"amount": "500.00", "type": "income", "category_id": cat_salary},
        headers=headers,
    )

    # Gastos: Alquiler (1200.00), Alimentación (250.00 + 150.00 = 400.00) -> Total = 1600.00
    client.post(
        "/api/v1/transactions",
        json={"amount": "250.00", "type": "expense", "category_id": cat_food},
        headers=headers,
    )
    client.post(
        "/api/v1/transactions",
        json={"amount": "1200.00", "type": "expense", "category_id": cat_rent},
        headers=headers,
    )
    client.post(
        "/api/v1/transactions",
        json={"amount": "150.00", "type": "expense", "category_id": cat_food},
        headers=headers,
    )

    res = client.get("/api/v1/reports/summary", headers=headers)
    assert res.status_code == 200
    data = res.json()

    assert Decimal(str(data["total_income"])) == Decimal("3500.00")
    assert Decimal(str(data["total_expense"])) == Decimal("1600.00")
    assert Decimal(str(data["balance"])) == Decimal("1900.00")

    breakdown = data["expenses_by_category"]
    # Solo incluye categorías con gastos (Salario no debe aparecer) y ordena de mayor a menor
    assert len(breakdown) == 2
    assert breakdown[0]["category_name"] == "Alquiler"
    assert Decimal(str(breakdown[0]["total_amount"])) == Decimal("1200.00")
    assert breakdown[1]["category_name"] == "Alimentación"
    assert Decimal(str(breakdown[1]["total_amount"])) == Decimal("400.00")

    income_breakdown = data["incomes_by_category"]
    # Solo incluye categorías con ingresos (Alquiler y Alimentación no deben aparecer)
    assert len(income_breakdown) == 1
    assert income_breakdown[0]["category_name"] == "Salario"
    assert Decimal(str(income_breakdown[0]["total_amount"])) == Decimal("3500.00")


def test_3_date_range_filters(client: TestClient) -> None:
    """Prueba 3. Filtro de fechas (rango completo y fecha única) aplicado a totales y desglose."""
    headers = _register_and_login(client, "rep3@fintrack.com")
    cat_income = _create_category(client, headers, "Ventas")
    cat_services = _create_category(client, headers, "Servicios")
    cat_transport = _create_category(client, headers, "Transporte")

    # Octubre
    client.post(
        "/api/v1/transactions",
        json={
            "amount": "1000.00",
            "type": "income",
            "date": "2026-10-10T10:00:00Z",
            "category_id": cat_income,
        },
        headers=headers,
    )
    client.post(
        "/api/v1/transactions",
        json={
            "amount": "200.00",
            "type": "expense",
            "date": "2026-10-15T10:00:00Z",
            "category_id": cat_services,
        },
        headers=headers,
    )

    # Noviembre
    client.post(
        "/api/v1/transactions",
        json={
            "amount": "2000.00",
            "type": "income",
            "date": "2026-11-05T10:00:00Z",
            "category_id": cat_income,
        },
        headers=headers,
    )
    client.post(
        "/api/v1/transactions",
        json={
            "amount": "350.00",
            "type": "expense",
            "date": "2026-11-12T10:00:00Z",
            "category_id": cat_transport,
        },
        headers=headers,
    )

    # Consultar solo noviembre (start_date y end_date)
    res_nov = client.get(
        "/api/v1/reports/summary?start_date=2026-11-01T00:00:00Z&end_date=2026-11-30T23:59:59Z",
        headers=headers,
    )
    assert res_nov.status_code == 200
    nov_data = res_nov.json()
    assert Decimal(str(nov_data["total_income"])) == Decimal("2000.00")
    assert Decimal(str(nov_data["total_expense"])) == Decimal("350.00")
    assert Decimal(str(nov_data["balance"])) == Decimal("1650.00")
    assert len(nov_data["expenses_by_category"]) == 1
    assert nov_data["expenses_by_category"][0]["category_name"] == "Transporte"
    assert Decimal(str(nov_data["expenses_by_category"][0]["total_amount"])) == Decimal("350.00")
    assert len(nov_data["incomes_by_category"]) == 1
    assert nov_data["incomes_by_category"][0]["category_name"] == "Ventas"
    assert Decimal(str(nov_data["incomes_by_category"][0]["total_amount"])) == Decimal("2000.00")

    # Consultar con una sola fecha (solo end_date hasta fin de octubre)
    res_until_oct = client.get(
        "/api/v1/reports/summary?end_date=2026-10-31T23:59:59Z",
        headers=headers,
    )
    assert res_until_oct.status_code == 200
    oct_data = res_until_oct.json()
    assert Decimal(str(oct_data["total_income"])) == Decimal("1000.00")
    assert Decimal(str(oct_data["total_expense"])) == Decimal("200.00")
    assert Decimal(str(oct_data["balance"])) == Decimal("800.00")
    assert len(oct_data["expenses_by_category"]) == 1
    assert oct_data["expenses_by_category"][0]["category_name"] == "Servicios"
    assert len(oct_data["incomes_by_category"]) == 1
    assert oct_data["incomes_by_category"][0]["category_name"] == "Ventas"
    assert Decimal(str(oct_data["incomes_by_category"][0]["total_amount"])) == Decimal("1000.00")


def test_4_user_isolation(client: TestClient) -> None:
    """Prueba 4. Aislamiento entre usuarios: el reporte de A nunca incluye datos de B."""
    headers_a = _register_and_login(client, "user_a_rep@fintrack.com")
    headers_b = _register_and_login(client, "user_b_rep@fintrack.com")

    cat_a = _create_category(client, headers_a, "Categoría A")
    cat_b = _create_category(client, headers_b, "Categoría Secreta B")

    client.post(
        "/api/v1/transactions",
        json={"amount": "1500.00", "type": "income", "category_id": cat_a},
        headers=headers_a,
    )
    client.post(
        "/api/v1/transactions",
        json={"amount": "400.00", "type": "expense", "category_id": cat_a},
        headers=headers_a,
    )

    # Transacciones masivas del usuario B
    client.post(
        "/api/v1/transactions",
        json={"amount": "99000.00", "type": "income", "category_id": cat_b},
        headers=headers_b,
    )
    client.post(
        "/api/v1/transactions",
        json={"amount": "55000.00", "type": "expense", "category_id": cat_b},
        headers=headers_b,
    )

    res_a = client.get("/api/v1/reports/summary", headers=headers_a)
    assert res_a.status_code == 200
    data_a = res_a.json()

    assert Decimal(str(data_a["total_income"])) == Decimal("1500.00")
    assert Decimal(str(data_a["total_expense"])) == Decimal("400.00")
    assert Decimal(str(data_a["balance"])) == Decimal("1100.00")
    assert len(data_a["expenses_by_category"]) == 1
    assert data_a["expenses_by_category"][0]["category_name"] == "Categoría A"
    assert len(data_a["incomes_by_category"]) == 1
    assert data_a["incomes_by_category"][0]["category_name"] == "Categoría A"
    assert Decimal(str(data_a["incomes_by_category"][0]["total_amount"])) == Decimal("1500.00")


def test_5_invalid_date_range(client: TestClient) -> None:
    """Prueba 5. Validación del rango de fechas: start_date > end_date devuelve HTTP 422."""
    headers = _register_and_login(client, "rep5@fintrack.com")

    res = client.get(
        "/api/v1/reports/summary?start_date=2026-12-01T00:00:00Z&end_date=2026-11-01T00:00:00Z",
        headers=headers,
    )
    assert res.status_code == 422
    assert res.json()["detail"] == "La fecha inicial no puede ser posterior a la fecha final"


def test_6_decimal_precision(client: TestClient) -> None:
    """Prueba 6. Precisión decimal: sin errores de punto flotante (0.10 + 0.20 = 0.30)."""
    headers = _register_and_login(client, "rep6@fintrack.com")
    cat = _create_category(client, headers, "Microtransacciones")

    for inc in ["0.10", "0.20", "100.05"]:
        client.post(
            "/api/v1/transactions",
            json={"amount": inc, "type": "income", "category_id": cat},
            headers=headers,
        )

    for exp in ["0.10", "0.20", "19.99", "33.33"]:
        client.post(
            "/api/v1/transactions",
            json={"amount": exp, "type": "expense", "category_id": cat},
            headers=headers,
        )

    res = client.get("/api/v1/reports/summary", headers=headers)
    assert res.status_code == 200
    data = res.json()

    # 0.10 + 0.20 + 100.05 = 100.35
    # 0.10 + 0.20 + 19.99 + 33.33 = 53.62
    # Balance: 100.35 - 53.62 = 46.73
    assert str(data["total_income"]) == "100.35"
    assert str(data["total_expense"]) == "53.62"
    assert str(data["balance"]) == "46.73"
    assert str(data["expenses_by_category"][0]["total_amount"]) == "53.62"
    assert str(data["incomes_by_category"][0]["total_amount"]) == "100.35"


def test_7_unauthenticated_and_negative_balance(client: TestClient) -> None:
    """Prueba 7. Protección JWT (401 sin token) y cálculo de balance negativo cuando gastos > ingresos."""
    assert client.get("/api/v1/reports/summary").status_code == 401

    headers = _register_and_login(client, "rep7@fintrack.com")
    cat = _create_category(client, headers, "Emergencias")

    client.post(
        "/api/v1/transactions",
        json={"amount": "100.00", "type": "income", "category_id": cat},
        headers=headers,
    )
    client.post(
        "/api/v1/transactions",
        json={"amount": "250.25", "type": "expense", "category_id": cat},
        headers=headers,
    )

    res = client.get("/api/v1/reports/summary", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert str(data["total_income"]) == "100.00"
    assert str(data["total_expense"]) == "250.25"
    assert str(data["balance"]) == "-150.25"


def test_8_swagger_openapi_registration(client: TestClient) -> None:
    """Prueba 8. Verificación de registro del endpoint /api/v1/reports/summary en OpenAPI/Swagger."""
    openapi_res = client.get("/openapi.json")
    assert openapi_res.status_code == 200
    schema = openapi_res.json()

    assert "/api/v1/reports/summary" in schema["paths"]
    get_op = schema["paths"]["/api/v1/reports/summary"]["get"]
    param_names = [p["name"] for p in get_op.get("parameters", [])]
    assert "start_date" in param_names
    assert "end_date" in param_names
    assert "ReportSummary" in schema["components"]["schemas"]
    assert "CategoryBreakdown" in schema["components"]["schemas"]
    report_props = schema["components"]["schemas"]["ReportSummary"]["properties"]
    assert "expenses_by_category" in report_props
    assert "incomes_by_category" in report_props


def test_9_incomes_by_category_ordering(client: TestClient) -> None:
    """Prueba 9. Desglose de ingresos por categoría ordenado de mayor a menor importe."""
    headers = _register_and_login(client, "rep9@fintrack.com")
    cat_salary = _create_category(client, headers, "Salario")
    cat_freelance = _create_category(client, headers, "Freelance")
    cat_dividends = _create_category(client, headers, "Dividendos")
    cat_food = _create_category(client, headers, "Comida")

    # Ingresos en múltiples categorías
    client.post(
        "/api/v1/transactions",
        json={"amount": "450.00", "type": "income", "category_id": cat_dividends},
        headers=headers,
    )
    client.post(
        "/api/v1/transactions",
        json={"amount": "2800.00", "type": "income", "category_id": cat_salary},
        headers=headers,
    )
    client.post(
        "/api/v1/transactions",
        json={"amount": "600.50", "type": "income", "category_id": cat_freelance},
        headers=headers,
    )
    client.post(
        "/api/v1/transactions",
        json={"amount": "599.50", "type": "income", "category_id": cat_freelance},
        headers=headers,
    )
    # Gasto que no debe aparecer en incomes_by_category
    client.post(
        "/api/v1/transactions",
        json={"amount": "120.00", "type": "expense", "category_id": cat_food},
        headers=headers,
    )

    res = client.get("/api/v1/reports/summary", headers=headers)
    assert res.status_code == 200
    data = res.json()

    incomes = data["incomes_by_category"]
    assert len(incomes) == 3
    assert [item["category_name"] for item in incomes] == [
        "Salario",
        "Freelance",
        "Dividendos",
    ]
    assert [str(item["total_amount"]) for item in incomes] == [
        "2800.00",
        "1200.00",
        "450.00",
    ]
