"""Review routes — due items, session management, answer submission."""

import json
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select as _select, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.services import review_service

router = APIRouter(prefix="/api/v1/reviews", tags=["reviews"])


class StartReviewRequest(BaseModel):
    item_ids: list[str]


class SubmitAnswerRequest(BaseModel):
    item_id: str
    given_answer: str
    is_correct: bool | None = None
    confidence: float = 0.5
    response_time_ms: int = 0


class FreeTextGradeRequest(BaseModel):
    item_id: str
    flashcard_id: str
    given_answer: str


@router.get("/due")
async def get_due_items(
    window_minutes: int = Query(120, ge=0, le=10080),
    grouped: bool = Query(True),
    db: AsyncSession = Depends(get_db),
):
    """Get review items due now or within the merge window."""
    if grouped:
        groups = await review_service.get_due_items_grouped(db, window_minutes)
        total = sum(g["total"] for g in groups)
        return {"total_due": total, "groups": groups}
    else:
        items = await review_service.get_due_items(db, window_minutes)
        return {
            "total_due": len(items),
            "items": [
                {
                    "id": i.id,
                    "topic_id": i.topic_id,
                    "flashcard": {
                        "id": i.flashcard.id,
                        "front": i.flashcard.front,
                        "back": i.flashcard.back,
                        "card_type": i.flashcard.card_type,
                        "options": i.flashcard.options,
                        "correct_answer": i.flashcard.correct_answer,
                        "explanation": i.flashcard.explanation,
                    } if i.flashcard else None,
                    "next_review_at": i.next_review_at.isoformat(),
                    "total_reviews": i.total_reviews,
                }
                for i in items
            ],
        }


@router.post("/sessions", status_code=201)
async def start_review_session(
    body: StartReviewRequest,
    db: AsyncSession = Depends(get_db),
):
    """Start a new review session with the selected items."""
    if not body.item_ids:
        raise HTTPException(status_code=400, detail="No items selected")

    session = await review_service.create_review_session(db, body.item_ids)

    # Load full flashcard data for each item
    from app.models.review import ReviewItem
    from app.models.flashcard import Flashcard

    items_data = []
    for item_id in body.item_ids:
        item_result = await db.execute(
            _select(ReviewItem).where(ReviewItem.id == item_id)
        )
        item = item_result.scalar_one_or_none()
        if not item:
            continue

        fc_result = await db.execute(
            _select(Flashcard).where(Flashcard.id == item.flashcard_id)
        )
        flashcard = fc_result.scalar_one_or_none()

        item_data = {
            "id": item.id,
            "topic_id": item.topic_id,
        }

        if flashcard:
            item_data["flashcard"] = {
                "id": flashcard.id,
                "card_type": flashcard.card_type,
                "front": flashcard.front,
                "back": flashcard.back,
                "options": json.loads(flashcard.options) if flashcard.options else None,
                "correct_answer": flashcard.correct_answer,
                "explanation": flashcard.explanation,
            }

        items_data.append(item_data)

    return {
        "session_id": session.id,
        "total": len(items_data),
        "items": items_data,
    }


@router.post("/sessions/{session_id}/answers")
async def submit_answer(
    session_id: str,
    body: SubmitAnswerRequest,
    db: AsyncSession = Depends(get_db),
):
    """Submit an answer for a review item. Updates FSRS state."""
    try:
        result = await review_service.process_answer(
            db,
            session_id=session_id,
            item_id=body.item_id,
            given_answer=body.given_answer,
            is_correct=body.is_correct if body.is_correct is not None else True,
            confidence=body.confidence,
            response_time_ms=body.response_time_ms,
        )
        await db.commit()
        return result
    except ValueError as e:
        await db.rollback()
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/sessions/{session_id}/complete")
async def complete_review_session(
    session_id: str,
    db: AsyncSession = Depends(get_db),
):
    """Complete a review session and get stats."""
    try:
        stats = await review_service.complete_session(db, session_id)
        await db.commit()
        return stats
    except ValueError as e:
        await db.rollback()
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/history")
async def get_history(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    """Get review session history."""
    return await review_service.get_review_history(db, limit, offset)


@router.post("/grade-free-text")
async def grade_free_text(
    body: FreeTextGradeRequest,
    db: AsyncSession = Depends(get_db),
):
    """AI-grade a free-text answer by comparing to the flashcard's model answer."""
    from app.models.flashcard import Flashcard
    from app.ai.client import deepseek

    fc_result = await db.execute(
        _select(Flashcard).where(Flashcard.id == body.flashcard_id)
    )
    flashcard = fc_result.scalar_one_or_none()
    if not flashcard:
        raise HTTPException(status_code=404, detail="Flashcard not found")

    model_answer = flashcard.correct_answer or flashcard.back

    result = await deepseek.chat_complete_json(
        [
            {
                "role": "system",
                "content": (
                    "You are evaluating a student's free-text answer against a model answer. "
                    "Output JSON: {\"is_correct\": bool, \"similarity\": 0.0-1.0, "
                    "\"feedback\": \"1-2 sentences of constructive feedback\"}"
                ),
            },
            {
                "role": "user",
                "content": (
                    f"Question: {flashcard.front}\n\n"
                    f"Model answer: {model_answer}\n\n"
                    f"Student answer: {body.given_answer}\n\n"
                    "Evaluate the student's answer."
                ),
            },
        ],
        temperature=0.3,
    )

    return {
        "is_correct": result.get("is_correct", False),
        "similarity": result.get("similarity", 0.5),
        "feedback": result.get("feedback", ""),
    }


@router.get("/calendar")
async def get_review_calendar(
    days: int = Query(90, ge=7, le=365),
    db: AsyncSession = Depends(get_db),
):
    """Get review item counts per day for the next N days (for calendar heatmap)."""
    from datetime import datetime, timedelta
    from app.models.review import ReviewItem

    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    end_date = today + timedelta(days=days)

    result = await db.execute(
        _select(ReviewItem).where(
            ReviewItem.next_review_at >= today,
            ReviewItem.next_review_at < end_date,
            ReviewItem.is_suspended == 0,
        )
    )
    items = result.scalars().all()

    from collections import Counter
    day_counts: Counter = Counter()
    for item in items:
        day = item.next_review_at.strftime("%Y-%m-%d")
        day_counts[day] += 1

    overdue_result = await db.execute(
        _select(func.count(ReviewItem.id)).where(
            ReviewItem.next_review_at < today,
            ReviewItem.is_suspended == 0,
        )
    )
    overdue = overdue_result.scalar_one()
    today_str = today.strftime("%Y-%m-%d")
    day_counts[today_str] = day_counts.get(today_str, 0) + overdue

    calendar = []
    max_count = 0
    for i in range(days):
        d = today + timedelta(days=i)
        date_str = d.strftime("%Y-%m-%d")
        count = day_counts.get(date_str, 0)
        if count > max_count:
            max_count = count
        calendar.append({
            "date": date_str,
            "count": count,
        })

    return {
        "today": today_str,
        "overdue": overdue,
        "calendar": calendar,
        "max_count": max_count,
    }
