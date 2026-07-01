"""Flashcard routes — list, create, update, delete."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models.flashcard import Flashcard
from app.models.review import ReviewItem
from app.srs.scheduler import create_initial_review_item

router = APIRouter(prefix="/api/v1", tags=["flashcards"])


class FlashcardCreate(BaseModel):
    front: str = Field(..., min_length=1)
    back: str = Field(..., min_length=1)
    concept_id: str | None = None


class FlashcardUpdate(BaseModel):
    front: str | None = None
    back: str | None = None


@router.get("/topics/{topic_id}/flashcards")
async def list_flashcards(topic_id: str, db: AsyncSession = Depends(get_db)):
    """List all flashcards for a topic, including subtopics."""
    from app.models.topic import Topic

    topic_result = await db.execute(select(Topic).where(Topic.id == topic_id))
    topic = topic_result.scalar_one_or_none()
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")

    topic_ids = await db.execute(
        select(Topic.id).where(
            (Topic.path.like(f"{topic.path}%")) | (Topic.id == topic_id)
        )
    )
    ids = [t[0] for t in topic_ids.all()]

    result = await db.execute(
        select(Flashcard)
        .where(Flashcard.topic_id.in_(ids))
        .order_by(Flashcard.created_at.desc())
    )
    flashcards = result.scalars().all()

    return [
        {
            "id": f.id,
            "concept_id": f.concept_id,
            "topic_id": f.topic_id,
            "card_type": f.card_type,
            "front": f.front,
            "back": f.back,
            "options": f.options,
            "correct_answer": f.correct_answer,
            "explanation": f.explanation,
            "source": f.source,
            "created_at": f.created_at.isoformat(),
            "updated_at": f.updated_at.isoformat(),
        }
        for f in flashcards
    ]


@router.post("/topics/{topic_id}/flashcards", status_code=201)
async def create_flashcard(topic_id: str, body: FlashcardCreate, db: AsyncSession = Depends(get_db)):
    """Create a new flashcard manually."""
    flashcard = Flashcard(
        topic_id=topic_id,
        concept_id=body.concept_id,
        front=body.front,
        back=body.back,
        source="manual",
    )
    db.add(flashcard)
    await db.flush()
    await db.refresh(flashcard)

    # Auto-create review item
    review_item = create_initial_review_item(
        flashcard_id=flashcard.id,
        topic_id=topic_id,
    )
    db.add(review_item)
    await db.flush()

    return {
        "id": flashcard.id,
        "topic_id": flashcard.topic_id,
        "front": flashcard.front,
        "back": flashcard.back,
        "source": flashcard.source,
    }


@router.put("/flashcards/{flashcard_id}")
async def update_flashcard(flashcard_id: str, body: FlashcardUpdate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Flashcard).where(Flashcard.id == flashcard_id))
    flashcard = result.scalar_one_or_none()
    if not flashcard:
        raise HTTPException(status_code=404, detail="Flashcard not found")

    if body.front is not None:
        flashcard.front = body.front
    if body.back is not None:
        flashcard.back = body.back
    await db.flush()

    return {"id": flashcard.id, "front": flashcard.front, "back": flashcard.back}


@router.delete("/flashcards/{flashcard_id}", status_code=204)
async def delete_flashcard(flashcard_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a flashcard and everything linked to it: concept, relationships,
    review items, and wiki files."""
    from app.models.concept import Concept, ConceptRelationship
    from app.wiki.file_ops import delete_concept_page
    from app.models.topic import Topic

    result = await db.execute(select(Flashcard).where(Flashcard.id == flashcard_id))
    flashcard = result.scalar_one_or_none()
    if not flashcard:
        raise HTTPException(status_code=404, detail="Flashcard not found")

    concept_id = flashcard.concept_id
    concept_name = None
    topic_name = None

    # 1. Delete the linked concept + its relationships
    if concept_id:
        concept_result = await db.execute(
            select(Concept).where(Concept.id == concept_id)
        )
        concept = concept_result.scalar_one_or_none()
        if concept:
            concept_name = concept.name

            # Get topic name for wiki cleanup
            topic_result = await db.execute(
                select(Topic).where(Topic.id == concept.topic_id)
            )
            topic = topic_result.scalar_one_or_none()
            if topic:
                topic_name = topic.name

            # Delete concept relationships (source and target)
            rels_result = await db.execute(
                select(ConceptRelationship).where(
                    (ConceptRelationship.source_concept_id == concept_id)
                    | (ConceptRelationship.target_concept_id == concept_id)
                )
            )
            for rel in rels_result.scalars().all():
                await db.delete(rel)

            # Delete the concept
            await db.delete(concept)

    # 2. Delete review items (cascade from FK, but be explicit)
    from app.models.review import ReviewItem
    items_result = await db.execute(
        select(ReviewItem).where(ReviewItem.flashcard_id == flashcard_id)
    )
    for item in items_result.scalars().all():
        await db.delete(item)

    # 3. Delete the flashcard
    await db.delete(flashcard)
    await db.flush()

    # 4. Clean up wiki files (best-effort, non-critical)
    if concept_name and topic_name:
        try:
            delete_concept_page(topic_name, concept_name)
        except Exception:
            pass
