from fastapi.testclient import TestClient

from app.data.projects_data import PROJECTS_DATA


def test_progress_persistence_and_saved_queries_and_auth(client: TestClient):
    # Register a local user
    reg = client.post(
        "/api/auth/register",
        json={"username": "tester_alex", "display_name": "Alex", "password": "secretpassword123"},
    )
    assert reg.status_code in (200, 409)
    if reg.status_code == 409:
        reg = client.post("/api/auth/login", json={"username": "tester_alex", "password": "secretpassword123"})
    token = reg.json()["access_token"]
    auth_headers = {"Authorization": f"Bearer {token}"}

    # Update lesson progress
    up = client.post(
        "/api/progress",
        headers=auth_headers,
        json={
            "lesson_id": "m01-l01",
            "status": "completed",
            "current_step": 5,
            "try_it_passed": True,
            "quiz_passed": True,
            "bookmarked": True,
            "time_spent_delta": 120,
        },
    )
    assert up.status_code == 200
    assert up.json()["status"] == "completed"

    # Read dashboard progress
    dash = client.get("/api/progress", headers=auth_headers)
    assert dash.status_code == 200
    d = dash.json()
    assert d["completed_lessons"] >= 1
    assert "m01-l01" in d["bookmarked_lesson_ids"]
    assert d["time_spent_seconds"] >= 120

    # Save & delete query
    sq = client.post(
        "/api/saved-queries",
        headers=auth_headers,
        json={"title": "Top Gear", "dataset": "trail_base", "sql_text": "SELECT * FROM gear_catalog;", "tags": ["basics"]},
    )
    assert sq.status_code == 200
    qid = sq.json()["id"]

    lst = client.get("/api/saved-queries", headers=auth_headers)
    assert any(item["id"] == qid for item in lst.json()["queries"])

    dl = client.delete(f"/api/saved-queries/{qid}", headers=auth_headers)
    assert dl.status_code == 200


def test_all_five_projects_checkpoints(client: TestClient):
    headers = {"X-Guest-Id": "pytest_projects"}
    for ds in ("college", "ecommerce", "banking", "employees", "sales"):
        client.post("/api/sql/reset", headers=headers, json={"dataset": ds})

    r_list = client.get("/api/projects", headers=headers)
    assert len(r_list.json()["projects"]) == 5

    for proj in PROJECTS_DATA:
        for cp in proj["checkpoints"]:
            res = client.post(
                f"/api/projects/{proj['slug']}/checkpoint",
                headers=headers,
                json={"checkpoint_id": cp["id"], "sql": cp["solution_sql"]},
            )
            assert res.status_code == 200, cp["id"]
            assert res.json()["is_correct"] is True, f"Project {proj['slug']} cp {cp['id']} failed: {res.json()}"
