from typing import Optional
from fastapi import APIRouter, Query

from app.data.reference_book import REFERENCE_ENTRIES
from app.services.curriculum_service import curriculum_service

router = APIRouter(tags=["reference"])


@router.get("/reference")
def list_reference(
    category: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
):
    items = REFERENCE_ENTRIES
    if category:
        items = [r for r in items if r["category"].lower() == category.lower()]
    if q:
        ql = q.lower().strip()
        items = [
            r
            for r in items
            if ql in r["title"].lower()
            or ql in r["definition"].lower()
            or ql in r["syntax"].lower()
            or any(ql in m.lower() for m in r["common_mistakes"])
        ]
    categories = sorted({r["category"] for r in REFERENCE_ENTRIES})
    return {"categories": categories, "entries": items}


@router.get("/search")
def global_search(q: str = Query(default="")):
    return curriculum_service.global_search(q)
