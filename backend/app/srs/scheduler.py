"""FSRS wrapper — spaced repetition scheduler (v5.x API)."""

import json
from datetime import datetime, timedelta, timezone
from fsrs import Scheduler, Card, State, Rating


# Global FSRS scheduler instance.
# Fixed-interval overrides per rating (applied after FSRS updates internal state).
_fsrs = Scheduler(maximum_interval=365)

FIXED_INTERVALS: dict[int, timedelta | None] = {
    1: timedelta(minutes=0),   # Again   → immediate re-review
    2: timedelta(hours=12),    # Hard    → 12 hours
    3: timedelta(hours=24),    # Good    → 1 day
    4: timedelta(days=4),      # Easy    → 4 days
}


def _to_naive_utc(dt: datetime) -> datetime:
    """Strip timezone info for storage (DB uses naive UTC)."""
    if dt.tzinfo is not None:
        return dt.replace(tzinfo=None)
    return dt


def _to_aware_utc(dt: datetime | None) -> datetime:
    """Add UTC timezone for FSRS (which requires aware datetimes)."""
    if dt is None:
        return datetime.now(timezone.utc)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def get_default_fsrs_state() -> dict:
    """Return the default FSRS state as a serializable dict."""
    card = Card()
    return card.to_dict()


def create_initial_review_item(
    flashcard_id: str,
    topic_id: str = "",
) -> "ReviewItem":
    """Create a new ReviewItem with initial FSRS state.

    First review is immediately due so cards can be reviewed right after learning.
    """
    from app.models.review import ReviewItem

    state = get_default_fsrs_state()
    now_utc = datetime.now(timezone.utc)
    return ReviewItem(
        flashcard_id=flashcard_id,
        topic_id=topic_id,
        fsrs_state=json.dumps(state),
        next_review_at=_to_naive_utc(now_utc),
    )


def _migrate_state(state_dict: dict, next_review_at: datetime) -> dict:
    """Migrate an old (v4) FSRS state dict to the v5 format."""
    # v5 format has "card_id" key; v4 format does not
    if "card_id" in state_dict:
        return state_dict

    # Map old state values: v4 had New=0, Learning=1, Review=2, Relearning=3
    # v5 has Learning=1, Review=2, Relearning=3 (no New)
    old_state = state_dict.get("state", 0)
    if old_state == 0:  # New → Learning
        new_state = State.Learning.value
    else:
        new_state = min(old_state, State.Relearning.value)

    # Determine step
    if new_state == State.Review.value:
        step = None
    else:
        step = 0

    # Convert next_review_at to aware UTC for due
    due_dt = next_review_at
    if due_dt.tzinfo is None:
        due_dt = due_dt.replace(tzinfo=timezone.utc)

    # Generate a card_id (epoch ms)
    import time
    card_id = int(datetime.now(timezone.utc).timestamp() * 1000)
    time.sleep(0.001)  # prevent collision per FSRS convention

    return {
        "card_id": card_id,
        "state": new_state,
        "step": step,
        "stability": float(state_dict.get("stability", 0)) if state_dict.get("stability") else None,
        "difficulty": float(state_dict.get("difficulty", 0)) if state_dict.get("difficulty") else None,
        "due": due_dt.isoformat(),
        "last_review": state_dict.get("last_review"),
    }


def process_review(review_item: "ReviewItem", rating: int) -> "ReviewItem":
    """Process a review response and update the FSRS state.

    Args:
        review_item: The ReviewItem being reviewed.
        rating: FSRS rating (1=Again, 2=Hard, 3=Good, 4=Easy).

    Returns the same review_item with updated fsrs_state and next_review_at.
    """
    # Reconstruct FSRS Card from stored state dict (with v4→v5 migration)
    state_dict = json.loads(review_item.fsrs_state)
    state_dict = _migrate_state(state_dict, review_item.next_review_at)
    card = Card.from_dict(state_dict)

    # Ensure last_review uses aware UTC datetime
    card.last_review = _to_aware_utc(card.last_review)

    # Convert 1-4 rating to FSRS Rating enum
    fsrs_rating_map = {1: Rating.Again, 2: Rating.Hard, 3: Rating.Good, 4: Rating.Easy}
    fsrs_rating = fsrs_rating_map.get(rating, Rating.Good)

    now_utc = datetime.now(timezone.utc)

    # Process the review (v5 API: review_card returns (Card, ReviewLog))
    updated_card, _review_log = _fsrs.review_card(card, fsrs_rating, review_datetime=now_utc)

    # Override due date with fixed interval for predictable scheduling
    interval = FIXED_INTERVALS.get(rating)
    if interval is not None:
        due = now_utc + interval
    else:
        due = updated_card.due

    # Update review_item
    review_item.fsrs_state = json.dumps(updated_card.to_dict())
    review_item.next_review_at = _to_naive_utc(due)
    review_item.total_reviews = (review_item.total_reviews or 0) + 1
    if rating == 1:  # Again = lapse
        review_item.total_lapses = (review_item.total_lapses or 0) + 1

    return review_item


def rating_from_correctness(is_correct: bool, confidence: float = 0.5) -> int:
    """Map correctness + confidence to a 1-4 FSRS rating.

    - Correct + high confidence → 4 (Easy)
    - Correct + medium confidence → 3 (Good)
    - Correct + low confidence → 2 (Hard)
    - Incorrect → 1 (Again)
    """
    if not is_correct:
        return 1
    if confidence >= 0.8:
        return 4
    if confidence >= 0.5:
        return 3
    return 2
