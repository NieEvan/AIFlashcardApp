"""Flashcard model — supports multiple card types: basic, mcq, free_text, definition."""

import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import Base


def new_uuid() -> str:
    return str(uuid.uuid4())


def now() -> datetime:
    return datetime.utcnow()


class Flashcard(Base):
    __tablename__ = "flashcards"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    concept_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("concepts.id", ondelete="SET NULL"), nullable=True, index=True
    )
    topic_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("topics.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # card_type: 'basic' | 'mcq' | 'free_text' | 'definition'
    card_type: Mapped[str] = mapped_column(String(20), default="basic")
    # For basic/definition cards: question goes in front, answer in back
    front: Mapped[str] = mapped_column(Text, nullable=False)
    back: Mapped[str] = mapped_column(Text, nullable=False)
    # For MCQ cards: JSON array of {label, text, is_correct}
    options: Mapped[str | None] = mapped_column(Text, nullable=True)
    # For MCQ/free_text: the expected answer
    correct_answer: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Optional explanation shown after answering
    explanation: Mapped[str | None] = mapped_column(Text, nullable=True)
    source: Mapped[str] = mapped_column(String(20), default="ai_card")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)

    # Relationships
    topic: Mapped["Topic"] = relationship("Topic", back_populates="flashcards")
    concept: Mapped["Concept | None"] = relationship("Concept", back_populates="flashcards")
    review_items: Mapped[list["ReviewItem"]] = relationship(
        "ReviewItem",
        foreign_keys="ReviewItem.flashcard_id",
        back_populates="flashcard",
    )
