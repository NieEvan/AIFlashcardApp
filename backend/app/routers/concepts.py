"""Concept routes — read concept details."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models.concept import Concept

router = APIRouter(prefix="/api/v1", tags=["concepts"])


@router.get("/concepts/{concept_id}")
async def get_concept(concept_id: str, db: AsyncSession = Depends(get_db)):
    """Get a single concept by ID."""
    result = await db.execute(select(Concept).where(Concept.id == concept_id))
    concept = result.scalar_one_or_none()
    if not concept:
        raise HTTPException(status_code=404, detail="Concept not found")
    return {
        "id": concept.id,
        "topic_id": concept.topic_id,
        "name": concept.name,
        "definition": concept.definition,
        "content": concept.content,
        "source_session_id": concept.source_session_id,
        "created_at": concept.created_at.isoformat(),
        "updated_at": concept.updated_at.isoformat(),
    }
