"""Topic model — hierarchical tree via adjacency list + materialized path."""

import uuid
from datetime import datetime
from sqlalchemy import String, Integer, DateTime, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import Base


def new_uuid() -> str:
    return str(uuid.uuid4())


def now() -> datetime:
    return datetime.utcnow()


class Topic(Base):
    __tablename__ = "topics"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    notebook_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("notebooks.id", ondelete="SET NULL"), nullable=True, index=True
    )
    parent_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("topics.id", ondelete="CASCADE"), nullable=True, index=True
    )
    path: Mapped[str] = mapped_column(String(500), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    icon: Mapped[str] = mapped_column(String(10), default="📘")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)

    # Relationships
    notebook: Mapped["Notebook | None"] = relationship(
        "Notebook", back_populates="topics"
    )
    parent: Mapped["Topic | None"] = relationship(
        "Topic", remote_side="Topic.id", back_populates="children"
    )
    children: Mapped[list["Topic"]] = relationship(
        "Topic", back_populates="parent", cascade="all, delete-orphan"
    )
    concepts: Mapped[list["Concept"]] = relationship(
        "Concept", back_populates="topic", cascade="all, delete-orphan"
    )
    learning_sessions: Mapped[list["LearningSession"]] = relationship(
        "LearningSession", back_populates="topic", cascade="all, delete-orphan"
    )
    learning_cards: Mapped[list["LearningCard"]] = relationship(
        "LearningCard", back_populates="topic", cascade="all, delete-orphan"
    )
    flashcards: Mapped[list["Flashcard"]] = relationship(
        "Flashcard", back_populates="topic", cascade="all, delete-orphan"
    )
    review_items: Mapped[list["ReviewItem"]] = relationship(
        "ReviewItem", back_populates="topic", cascade="all, delete-orphan"
    )
