"""Review service — due items, session management, answer processing."""

import json
from datetime import datetime, timedelta
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.review import ReviewItem, ReviewSession, ReviewAnswer
from app.models.flashcard import Flashcard
from app.srs.scheduler import process_review, rating_from_correctness


async def get_due_items(
    db: AsyncSession,
    window_minutes: int = 120,
) -> list[ReviewItem]:
    """Get review_items due now or within the merge window, not suspended."""
    cutoff = datetime.utcnow() + timedelta(minutes=window_minutes)
    result = await db.execute(
        select(ReviewItem)
        .where(
            ReviewItem.next_review_at <= cutoff,
            ReviewItem.is_suspended == 0,
        )
        .order_by(ReviewItem.next_review_at)
    )
    items = result.scalars().all()

    # Eager-load flashcard
    for item in items:
        fc_result = await db.execute(
            select(Flashcard).where(Flashcard.id == item.flashcard_id)
        )
        item.flashcard = fc_result.scalar_one_or_none()

    return items


async def get_due_items_grouped(
    db: AsyncSession,
    window_minutes: int = 120,
) -> list[dict]:
    """Get due items grouped by topic for the review setup screen."""
    items = await get_due_items(db, window_minutes)

    by_topic: dict[str, dict] = {}
    for item in items:
        topic_id = item.topic_id
        if topic_id not in by_topic:
            from app.models.topic import Topic
            topic_result = await db.execute(
                select(Topic).where(Topic.id == topic_id)
            )
            topic = topic_result.scalar_one_or_none()
            by_topic[topic_id] = {
                "topic_id": topic_id,
                "topic_name": topic.name if topic else "Unknown",
                "total": 0,
                "items": [],
            }

        by_topic[topic_id]["total"] += 1
        flashcard_data = None
        if item.flashcard:
            flashcard_data = {
                "id": item.flashcard.id,
                "front": item.flashcard.front,
                "back": item.flashcard.back,
                "card_type": item.flashcard.card_type,
                "options": item.flashcard.options,
                "correct_answer": item.flashcard.correct_answer,
                "explanation": item.flashcard.explanation,
            }
        by_topic[topic_id]["items"].append({
            "id": item.id,
            "flashcard": flashcard_data,
            "next_review_at": item.next_review_at.isoformat(),
            "total_reviews": item.total_reviews,
        })

    return list(by_topic.values())


async def create_review_session(
    db: AsyncSession,
    item_ids: list[str],
) -> ReviewSession:
    """Create a new review session with the given items (shuffled)."""
    import random
    random.shuffle(item_ids)

    session = ReviewSession(
        total_items=len(item_ids),
        status="in_progress",
    )
    db.add(session)
    await db.flush()

    return session


async def process_answer(
    db: AsyncSession,
    session_id: str,
    item_id: str,
    given_answer: str,
    is_correct: bool,
    confidence: float = 0.5,
    response_time_ms: int = 0,
) -> dict:
    """Process a single review answer. Updates FSRS state on the review_item.

    Returns the result with next_review info.
    """
    # Get the review item
    item_result = await db.execute(
        select(ReviewItem).where(ReviewItem.id == item_id)
    )
    item = item_result.scalar_one_or_none()
    if not item:
        raise ValueError(f"Review item {item_id} not found")

    # Determine FSRS rating
    fsrs_rating = rating_from_correctness(is_correct, confidence)

    # Update FSRS state
    item = process_review(item, fsrs_rating)

    # Create review answer record
    answer = ReviewAnswer(
        review_session_id=session_id,
        review_item_id=item_id,
        given_answer=given_answer,
        is_correct=1 if is_correct else 0,
        fsrs_rating=fsrs_rating,
        response_time_ms=response_time_ms,
    )
    db.add(answer)
    await db.flush()

    # Parse updated FSRS state
    fsrs_state = json.loads(item.fsrs_state)

    return {
        "is_correct": is_correct,
        "fsrs_rating": fsrs_rating,
        "next_review_at": item.next_review_at.isoformat(),
        "stability": fsrs_state.get("stability", 0),
        "difficulty": fsrs_state.get("difficulty", 0),
        "total_reviews": item.total_reviews,
    }


async def complete_session(
    db: AsyncSession,
    session_id: str,
) -> dict:
    """Mark a review session as complete and compute stats."""
    session_result = await db.execute(
        select(ReviewSession).where(ReviewSession.id == session_id)
    )
    session = session_result.scalar_one_or_none()
    if not session:
        raise ValueError(f"Session {session_id} not found")

    # Compute stats from answers
    answers_result = await db.execute(
        select(ReviewAnswer).where(ReviewAnswer.review_session_id == session_id)
    )
    answers = answers_result.scalars().all()

    correct = sum(1 for a in answers if a.is_correct)
    total = len(answers)
    avg_rating = sum(a.fsrs_rating for a in answers) / max(total, 1)

    session.completed_at = datetime.utcnow()
    session.correct_count = correct
    session.total_items = total
    session.average_rating = round(avg_rating, 2)
    session.status = "completed"
    await db.flush()

    return {
        "session_id": session_id,
        "total": total,
        "correct": correct,
        "accuracy": round(correct / max(total, 1) * 100, 1),
        "average_rating": session.average_rating,
        "completed_at": session.completed_at.isoformat(),
    }


async def get_review_history(
    db: AsyncSession,
    limit: int = 20,
    offset: int = 0,
) -> list[dict]:
    """Get paginated review session history."""
    result = await db.execute(
        select(ReviewSession)
        .order_by(ReviewSession.started_at.desc())
        .offset(offset)
        .limit(limit)
    )
    sessions = result.scalars().all()

    return [
        {
            "id": s.id,
            "started_at": s.started_at.isoformat(),
            "completed_at": s.completed_at.isoformat() if s.completed_at else None,
            "total_items": s.total_items,
            "correct_count": s.correct_count,
            "average_rating": s.average_rating,
            "status": s.status,
        }
        for s in sessions
    ]
