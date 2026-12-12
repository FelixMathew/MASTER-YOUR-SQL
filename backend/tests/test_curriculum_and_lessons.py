from fastapi.testclient import TestClient

from app.services.curriculum_service import curriculum_service


HEADERS = {"X-Guest-Id": "pytest_curriculum"}


def test_curriculum_completeness():
    assert len(curriculum_service.modules) == 12
    assert len(curriculum_service.lessons) >= 100
    for lesson in curriculum_service.lessons:
        assert lesson["learning_objective"]
        assert lesson["real_life_analogy"]
        assert lesson["simple_definition"]
        assert lesson["tamil_explanation"]
        assert lesson["sql_query"]
        assert len(lesson["line_explanations"]) >= 1
        assert len(lesson["common_mistakes"]) >= 1
        assert len(lesson["hints"]) >= 1
        assert len(lesson["quick_quiz"]) >= 3
        assert len(lesson["steps"]) >= 4


def test_every_lesson_sql_and_try_it_executes_against_real_postgres(client: TestClient):
    # Reset datasets before validating all 136 lessons cleanly
    for ds in ("trail_base", "ecommerce", "college", "banking", "employees", "sales", "sandbox"):
        client.post("/api/sql/reset", headers=HEADERS, json={"dataset": ds})

    for lesson in curriculum_service.lessons:
        # 1) Execute lesson demonstration SQL
        r_demo = client.post(
            "/api/sql/execute",
            headers=HEADERS,
            json={
                "sql": lesson["sql_query"],
                "dataset": lesson["dataset"],
                "lesson_id": lesson["id"],
                "preview_rollback": True,
            },
        )
        assert r_demo.status_code == 200, lesson["id"]
        assert r_demo.json()["ok"] is True, f"Demo SQL failed for {lesson['id']}: {r_demo.json()}"

        # 2) Verify lesson Try-It solution passes check-try-it semantic evaluator
        r_try = client.post(
            f"/api/lessons/{lesson['id']}/check-try-it",
            headers=HEADERS,
            json={"sql": lesson["try_it_solution_sql"]},
        )
        assert r_try.status_code == 200, lesson["id"]
        assert r_try.json()["is_correct"] is True, f"Try-it failed for {lesson['id']}: {r_try.json()}"
