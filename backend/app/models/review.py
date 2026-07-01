"""ReviewItem, ReviewSession, and ReviewAnswer models."""

import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, Text, Integer, Float, CheckConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import Base


def new_uuid() -> str:
    return str(uuid.uuid4())


def now() -> datetime:
    return datetime.utcnow()


class ReviewItem(Base):
    __tablename__ = "review_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    flashcard_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("flashcards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    topic_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("topics.id", ondelete="CASCADE"), nullable=False, index=True
    )
    fsrs_state: Mapped[str] = mapped_column(Text, nullable=False)
    next_review_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, index=True)
    total_reviews: Mapped[int] = mapped_column(Integer, default=0)
    total_lapses: Mapped[int] = mapped_column(Integer, default=0)
    is_suspended: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)

    # Relationships
    topic: Mapped["Topic"] = relationship("Topic", back_populates="review_items")
    flashcard: Mapped["Flashcard"] = relationship(
        "Flashcard",
        foreign_keys=[flashcard_id],
        back_populates="review_items",
    )
    answers: Mapped[list["ReviewAnswer"]] = relationship(
        "ReviewAnswer", back_populates="review_item", cascade="all, delete-orphan"
    )


class ReviewSession(Base):
    __tablename__ = "review_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    total_items: Mapped[int] = mapped_column(Integer, default=0)
    correct_count: Mapped[int] = mapped_column(Integer, default=0)
    average_rating: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="in_progress")

    # Relationships
    answers: Mapped[list["ReviewAnswer"]] = relationship(
        "ReviewAnswer", back_populates="review_session", cascade="all, delete-orphan"
    )


class ReviewAnswer(Base):
    __tablename__ = "review_answers"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    review_session_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("review_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    review_item_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("review_items.id", ondelete="CASCADE"), nullable=False, index=True
    )
    given_answer: Mapped[str] = mapped_column(Text, nullable=False)
    is_correct: Mapped[int] = mapped_column(Integer, nullable=False)
    fsrs_rating: Mapped[int] = mapped_column(Integer, nullable=False)
    response_time_ms: Mapped[int] = mapped_column(Integer, default=0)
    answered_at: Mapped[datetime] = mapped_column(DateTime, default=now)

    # Relationships
    review_session: Mapped["ReviewSession"] = relationship(
        "ReviewSession", back_populates="answers"
    )
    review_item: Mapped["ReviewItem"] = relationship("ReviewItem", back_populates="answers")
