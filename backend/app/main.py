"""FastAPI application entry point."""

import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from app.config import settings
from app.database import engine, async_session_factory
from app.models import Base
from app.routers import (
    topics, learning_sessions, graph, flashcards, wiki, concepts,
    notebooks, reviews, notifications, lint, settings, sync, ingest,
)


async def create_tables():
    """Create all tables on startup and apply migrations."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

        # ── Migrations for schema changes ──────────────────────────
        # Add flashcard card_type / options / correct_answer / explanation columns
        for col, col_type in [
            ("card_type", "VARCHAR(20) DEFAULT 'basic'"),
            ("options", "TEXT"),
            ("correct_answer", "TEXT"),
            ("explanation", "TEXT"),
        ]:
            try:
                await conn.execute(
                    text(f"ALTER TABLE flashcards ADD COLUMN {col} {col_type}")
                )
            except Exception:
                pass  # Column already exists


async def notification_scheduler():
    """Background task: periodically check for due review items and create notifications."""
    while True:
        try:
            await asyncio.sleep(300)  # Every 5 minutes
            async with async_session_factory() as db:
                from sqlalchemy import select, func
                from app.models.review import ReviewItem
                from app.models.notification import Notification
                from datetime import datetime

                # Count due items
                result = await db.execute(
                    select(func.count(ReviewItem.id)).where(
                        ReviewItem.next_review_at <= datetime.utcnow(),
                        ReviewItem.is_suspended == 0,
                    )
                )
                due_count = result.scalar_one()

                if due_count > 0:
                    # Check if there's already an unread "review_due" notification
                    existing = await db.execute(
                        select(Notification).where(
                            Notification.type == "review_due",
                            Notification.is_read == 0,
                        )
                    )
                    if existing.scalar_one_or_none() is None:
                        notif = Notification(
                            type="review_due",
                            title="Reviews Due",
                            message=f"You have {due_count} review item(s) waiting.",
                            action_url="/review",
                        )
                        db.add(notif)
                        await db.commit()
        except Exception:
            pass  # Never let the scheduler crash


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan — create tables and start background tasks."""
    await create_tables()
    task = asyncio.create_task(notification_scheduler())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass
    await engine.dispose()


app = FastAPI(
    title="Studying App",
    description="AI-powered studying app with active recall and spaced repetition",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(topics.router)
app.include_router(learning_sessions.router)
app.include_router(graph.router)
app.include_router(flashcards.router)
app.include_router(wiki.router)
app.include_router(concepts.router)
app.include_router(notebooks.router)
app.include_router(reviews.router)
app.include_router(notifications.router)
app.include_router(lint.router)
app.include_router(settings.router)
app.include_router(sync.router)
app.include_router(ingest.router)


@app.get("/api/health")
async def health_check():
    return {"status": "ok", "version": "0.1.0"}
