from fastapi.testclient import TestClient


def test_health_endpoint_and_postgres(client: TestClient):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["app_database"] == "connected"
    assert data["practice_database"] == "connected"
    assert "PostgreSQL" in (data["postgres_version"] or "")
    assert data["modules_count"] == 12
    assert data["lessons_count"] >= 100


def test_schema_inspection_all_datasets(client: TestClient):
    expected = {
        "trail_base": {"gear_catalog", "gear_suppliers", "gear_orders"},
        "ecommerce": {"categories", "customers", "products", "inventory", "orders", "order_items", "payments"},
        "college": {"departments", "instructors", "courses", "students", "enrollments"},
        "banking": {"branches", "customers", "accounts", "transactions"},
        "employees": {"departments", "employees", "salaries", "projects", "employee_projects"},
        "sales": {"regions", "customers", "products", "orders", "order_items", "sales_events"},
    }
    for ds, tables in expected.items():
        r = client.get(f"/api/sql/schema?dataset={ds}")
        assert r.status_code == 200
        got_names = {t["table_name"] for t in r.json()["tables"]}
        assert tables.issubset(got_names)
