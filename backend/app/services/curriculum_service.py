from typing import Any, Dict, List, Optional

from app.data.curriculum_part1 import MODULE_1_META, MODULE_2_META, MODULE_3_META, get_part1_lessons
from app.data.curriculum_part2 import MODULE_4_META, MODULE_5_META, MODULE_6_META, get_part2_lessons
from app.data.curriculum_part3 import MODULE_7_META, MODULE_8_META, MODULE_9_META, get_part3_lessons
from app.data.curriculum_part4 import MODULE_10_META, MODULE_11_META, MODULE_12_META, get_part4_lessons
from app.data.interview_bank import INTERVIEW_QUESTIONS
from app.data.practice_problems import PRACTICE_PROBLEMS
from app.data.projects_data import PROJECTS_DATA
from app.data.quizzes import QUIZZES
from app.data.reference_book import REFERENCE_ENTRIES


MODULES_META: List[Dict[str, Any]] = [
    MODULE_1_META,
    MODULE_2_META,
    MODULE_3_META,
    MODULE_4_META,
    MODULE_5_META,
    MODULE_6_META,
    MODULE_7_META,
    MODULE_8_META,
    MODULE_9_META,
    MODULE_10_META,
    MODULE_11_META,
    MODULE_12_META,
]


class CurriculumService:
    def __init__(self) -> None:
        raw_lessons: List[Dict[str, Any]] = (
            get_part1_lessons()
            + get_part2_lessons()
            + get_part3_lessons()
            + get_part4_lessons()
        )
        # Sort stably by module_order, order
        raw_lessons.sort(key=lambda item: (item["module_order"], item["order"]))

        # Wire prev / next lesson links cleanly across all 136 lessons
        for idx, lesson in enumerate(raw_lessons):
            lesson["prev_lesson_id"] = raw_lessons[idx - 1]["id"] if idx > 0 else None
            lesson["next_lesson_id"] = raw_lessons[idx + 1]["id"] if idx + 1 < len(raw_lessons) else None

        self.lessons: List[Dict[str, Any]] = raw_lessons
        self.lessons_by_id: Dict[str, Dict[str, Any]] = {l["id"]: l for l in raw_lessons}
        self.lessons_by_slug: Dict[str, Dict[str, Any]] = {l["slug"]: l for l in raw_lessons}

        self.modules: List[Dict[str, Any]] = []
        for mod in MODULES_META:
            mod_lessons = [
                {
                    "id": l["id"],
                    "slug": l["slug"],
                    "module_id": l["module_id"],
                    "module_order": l["module_order"],
                    "order": l["order"],
                    "title": l["title"],
                    "difficulty": l["difficulty"],
                    "estimated_minutes": l["estimated_minutes"],
                    "dataset": l["dataset"],
                    "learning_objective": l["learning_objective"],
                }
                for l in raw_lessons
                if l["module_id"] == mod["id"]
            ]
            self.modules.append({**mod, "lessons": mod_lessons})

        self.practice_by_id: Dict[str, Dict[str, Any]] = {p["id"]: p for p in PRACTICE_PROBLEMS}
        self.quizzes_by_id: Dict[str, Dict[str, Any]] = {q["id"]: q for q in QUIZZES}
        self.interview_by_id: Dict[str, Dict[str, Any]] = {q["id"]: q for q in INTERVIEW_QUESTIONS}
        self.projects_by_slug: Dict[str, Dict[str, Any]] = {p["slug"]: p for p in PROJECTS_DATA}

    def get_lesson(self, lesson_key: str) -> Optional[Dict[str, Any]]:
        return self.lessons_by_id.get(lesson_key) or self.lessons_by_slug.get(lesson_key)

    def global_search(self, query: str) -> Dict[str, Any]:
        q = query.strip().lower()
        if not q:
            return {"lessons": [], "reference": [], "practice": [], "interview": [], "projects": []}

        lesson_hits = [
            {
                "id": l["id"],
                "slug": l["slug"],
                "title": l["title"],
                "module_title": l["module_title"],
                "difficulty": l["difficulty"],
                "dataset": l["dataset"],
            }
            for l in self.lessons
            if q in l["title"].lower()
            or q in l["learning_objective"].lower()
            or q in l["sql_query"].lower()
            or q in l["module_title"].lower()
        ][:15]

        ref_hits = [
            {"id": r["id"], "title": r["title"], "category": r["category"], "definition": r["definition"]}
            for r in REFERENCE_ENTRIES
            if q in r["title"].lower()
            or q in r["definition"].lower()
            or q in r["syntax"].lower()
            or any(q in m.lower() for m in r["common_mistakes"])
        ][:10]

        practice_hits = [
            {"id": p["id"], "slug": p["slug"], "title": p["title"], "difficulty": p["difficulty"], "topic": p["topic"]}
            for p in PRACTICE_PROBLEMS
            if q in p["title"].lower() or q in p["topic"].lower() or q in p["prompt"].lower()
        ][:10]

        interview_hits = [
            {"id": i["id"], "title": i["title"], "difficulty": i["difficulty"], "category": i["category"]}
            for i in INTERVIEW_QUESTIONS
            if q in i["title"].lower() or q in i["category"].lower() or q in i["question"].lower()
        ][:8]

        project_hits = [
            {"slug": p["slug"], "title": p["title"], "difficulty": p["difficulty"]}
            for p in PROJECTS_DATA
            if q in p["title"].lower() or q in p["summary"].lower()
        ]

        return {
            "lessons": lesson_hits,
            "reference": ref_hits,
            "practice": practice_hits,
            "interview": interview_hits,
            "projects": project_hits,
        }


curriculum_service = CurriculumService()
