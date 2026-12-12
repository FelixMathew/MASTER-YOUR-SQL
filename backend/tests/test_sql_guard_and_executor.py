from fastapi.testclient import TestClient


HEADERS = {"X-Guest-Id": "pytest_exec_suite"}


def test_select_gear_catalog_exact_rows(client: TestClient):
    r = client.post(
        "/api/sql/execute",
        headers=HEADERS,
        json={"sql": "SELECT record_id, display_name, gear_group, unit_price, rating_score FROM gear_catalog ORDER BY record_id;", "dataset": "trail_base"},
    )
    assert r.status_code == 200
    data = r.json()
    assert data["ok"] is True
    assert data["row_count"] == 6
    assert data["columns"] == ["record_id", "display_name", "gear_group", "unit_price", "rating_score"]
    assert data["rows"][0][:3] == [1, "Lantern", "Night Gear"]
    assert len(data["source_tables"]) >= 1


def test_where_and_order_by(client: TestClient):
    r = client.post(
        "/api/sql/execute",
        headers=HEADERS,
        json={"sql": "SELECT display_name, unit_price FROM gear_catalog WHERE gear_group = 'Camp Gear' ORDER BY unit_price DESC;", "dataset": "trail_base"},
    )
    assert r.status_code == 200
    data = r.json()
    assert data["ok"] is True
    assert [row[0] for row in data["rows"]] == ["Dry Bag", "Sleeping Mat", "Camp Stool"]


def test_inner_and_left_join(client: TestClient):
    r_inner = client.post(
        "/api/sql/execute",
        headers=HEADERS,
        json={"sql": "SELECT DISTINCT g.display_name FROM gear_catalog g INNER JOIN gear_orders o ON o.record_id = g.record_id;", "dataset": "trail_base"},
    )
    assert r_inner.json()["ok"] is True
    assert r_inner.json()["row_count"] == 5  # Recharge Plug has no orders

    r_left = client.post(
        "/api/sql/execute",
        headers=HEADERS,
        json={"sql": "SELECT g.display_name, o.order_id FROM gear_catalog g LEFT JOIN gear_orders o ON o.record_id = g.record_id WHERE o.order_id IS NULL;", "dataset": "trail_base"},
    )
    assert r_left.json()["ok"] is True
    assert r_left.json()["rows"] == [["Recharge Plug", None]]


def test_group_by_having_cte_and_window(client: TestClient):
    r_grp = client.post(
        "/api/sql/execute",
        headers=HEADERS,
        json={"sql": "SELECT gear_group, COUNT(*) AS c FROM gear_catalog GROUP BY gear_group HAVING COUNT(*) >= 2;", "dataset": "trail_base"},
    )
    assert r_grp.json()["rows"] == [["Camp Gear", 3]]

    r_win = client.post(
        "/api/sql/execute",
        headers=HEADERS,
        json={
            "sql": "WITH r AS (SELECT department_id, full_name, salary, DENSE_RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS rk FROM employees) SELECT department_id, full_name FROM r WHERE rk = 1 ORDER BY department_id;",
            "dataset": "employees",
        },
    )
    assert r_win.json()["ok"] is True
    assert r_win.json()["row_count"] == 4


def test_isolated_mutations_and_reset(client: TestClient):
    # Reset first
    client.post("/api/sql/reset", headers=HEADERS, json={"dataset": "trail_base"})

    # Insert, update, delete
    ins = client.post(
        "/api/sql/execute",
        headers=HEADERS,
        json={
            "sql": "INSERT INTO gear_catalog (record_id, display_name, gear_group, unit_price, rating_score) VALUES (99, 'Test Torch', 'Night Gear', 30, 4.5) RETURNING record_id;",
            "dataset": "trail_base",
            "capture_diff": True,
        },
    )
    assert ins.json()["ok"] is True
    assert ins.json()["mutated_database"] is True
    assert ins.json()["before_snapshot"] is not None
    assert ins.json()["after_snapshot"] is not None

    # Verify inserted row persists in isolated workspace
    chk = client.post(
        "/api/sql/execute",
        headers=HEADERS,
        json={"sql": "SELECT COUNT(*) FROM gear_catalog;", "dataset": "trail_base"},
    )
    assert chk.json()["rows"] == [[7]]

    # Reset database restores 6 rows
    rst = client.post("/api/sql/reset", headers=HEADERS, json={"dataset": "trail_base"})
    assert rst.json()["ok"] is True

    chk2 = client.post(
        "/api/sql/execute",
        headers=HEADERS,
        json={"sql": "SELECT COUNT(*) FROM gear_catalog;", "dataset": "trail_base"},
    )
    assert chk2.json()["rows"] == [[6]]


def test_explain_plan_and_invalid_sql_and_security(client: TestClient):
    exp = client.post(
        "/api/sql/execute",
        headers=HEADERS,
        json={"sql": "EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM sales_events WHERE event_id = 42;", "dataset": "sales"},
    )
    assert exp.json()["ok"] is True
    assert exp.json()["explain_plan"] is not None

    bad = client.post(
        "/api/sql/execute",
        headers=HEADERS,
        json={"sql": "SELECT * FROM nonexistent_table_xyz;", "dataset": "trail_base"},
    )
    assert bad.json()["ok"] is False
    assert bad.json()["error_hint"] is not None

    # Security checks
    for dangerous_sql in [
        "SELECT * FROM pg_read_file('/etc/passwd');",
        "SELECT * FROM sql_mastery_app.users;",
        "COPY gear_catalog TO PROGRAM 'whoami';",
        "DROP DATABASE sql_mastery_app;",
        "SELECT pg_sleep(5);",
    ]:
        sec = client.post("/api/sql/execute", headers=HEADERS, json={"sql": dangerous_sql, "dataset": "trail_base"})
        assert sec.json()["ok"] is False


def test_row_limit_truncation(client: TestClient):
    r = client.post(
        "/api/sql/execute",
        headers=HEADERS,
        json={"sql": "SELECT event_id FROM sales_events ORDER BY event_id;", "dataset": "sales"},
    )
    data = r.json()
    assert data["ok"] is True
    assert data["row_count"] == 500
    assert data["truncated"] is True
