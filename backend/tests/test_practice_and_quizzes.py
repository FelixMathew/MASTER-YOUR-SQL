from fastapi.testclient import TestClient

from app.data.interview_bank import INTERVIEW_QUESTIONS
from app.data.practice_problems import PRACTICE_PROBLEMS


HEADERS = {"X-Guest-Id": "pytest_practice"}


def test_all_practice_problems_pass_real_postgres(client: TestClient):
    for ds in ("trail_base", "ecommerce", "college", "banking", "employees", "sales"):
        client.post("/api/sql/reset", headers=HEADERS, json={"dataset": ds})

    for prob in PRACTICE_PROBLEMS:
        r = client.post(
            "/api/practice/submit",
            headers=HEADERS,
            json={"problem_id": prob["id"], "sql": prob["solution_sql"]},
        )
        assert r.status_code == 200, prob["id"]
        data = r.json()
        assert data["is_correct"] is True, f"Practice problem {prob['id']} failed: {data}"


def test_whitespace_and_case_insensitivity_in_practice(client: TestClient):
    r = client.post(
        "/api/practice/submit",
        headers=HEADERS,
        json={
            "problem_id": "p01",
            "sql": "select   record_id, display_name , unit_price   from  gear_catalog where gear_group = 'Camp Gear' order by unit_price asc",
        },
    )
    assert r.json()["is_correct"] is True


def test_quizzes_list_and_submit(client: TestClient):
    q_list = client.get("/api/quizzes", headers=HEADERS)
    assert q_list.status_code == 200
    assert len(q_list.json()["quizzes"]) >= 4

    submit = client.post(
        "/api/quizzes/quiz-foundations/submit",
        headers=HEADERS,
        json={
            "duration_seconds": 45,
            "answers": {
                "qf-1": 0,
                "qf-2": 0,
                "qf-3": ["SELECT display_name, unit_price", "FROM gear_catalog", "WHERE unit_price >= 40", "ORDER BY unit_price DESC"],
                "qf-4": {
                    "One-to-Many (Departments → Students)": "Foreign Key on child table (`students.department_id`)",
                    "Many-to-Many (Students ↔ Courses)": "Junction table (`enrollments`) with two FKs",
                    "One-to-One (Products → Inventory)": "Foreign Key with a `UNIQUE` constraint",
                },
            },
        },
    )
    assert submit.status_code == 200
    data = submit.json()
    assert data["score"] == 4
    assert data["accuracy_pct"] == 100.0


def test_all_interview_solutions_pass(client: TestClient):
    for q in INTERVIEW_QUESTIONS:
        r = client.post(
            "/api/interview/submit",
            headers=HEADERS,
            json={"question_id": q["id"], "sql": q["solution_sql"]},
        )
        assert r.status_code == 200, q["id"]
        assert r.json()["is_correct"] is True, f"Interview {q['id']} failed: {r.json()}"
