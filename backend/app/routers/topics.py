"""Topic CRUD routes."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.schemas.topic import TopicCreate, TopicUpdate, TopicReorder, TopicResponse, TopicTreeResponse
from app.services import topic_service

router = APIRouter(prefix="/api/v1/topics", tags=["topics"])


@router.get("", response_model=list[TopicTreeResponse])
async def list_topics(
    tree: bool = True,
    notebook_id: str | None = Query(None),
    db: AsyncSession = Depends(get_db),
):
    """List topics. Set ?notebook_id=... to filter by notebook. Returns tree by default."""
    return await topic_service.get_topic_tree(db, notebook_id=notebook_id)


@router.post("", response_model=TopicResponse, status_code=201)
async def create_topic(data: TopicCreate, db: AsyncSession = Depends(get_db)):
    """Create a new topic."""
    topic = await topic_service.create_topic(
        db,
        name=data.name,
        notebook_id=data.notebook_id,
        parent_id=data.parent_id,
        description=data.description,
        icon=data.icon,
    )
    return topic


@router.get("/{topic_id}", response_model=TopicResponse)
async def get_topic(topic_id: str, db: AsyncSession = Depends(get_db)):
    """Get a single topic by ID."""
    topic = await topic_service.get_topic(db, topic_id)
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")
    return topic


@router.put("/{topic_id}", response_model=TopicResponse)
async def update_topic(topic_id: str, data: TopicUpdate, db: AsyncSession = Depends(get_db)):
    """Update a topic."""
    topic = await topic_service.update_topic(
        db, topic_id,
        name=data.name,
        notebook_id=data.notebook_id,
        parent_id=data.parent_id,
        description=data.description,
        icon=data.icon,
    )
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")
    return topic


@router.delete("/{topic_id}", status_code=204)
async def delete_topic(topic_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a topic and all its descendants. Also cleans up wiki files."""
    deleted = await topic_service.delete_topic(db, topic_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Topic not found")


@router.patch("/{topic_id}/reorder", response_model=TopicResponse)
async def reorder_topic(topic_id: str, data: TopicReorder, db: AsyncSession = Depends(get_db)):
    """Reorder a topic among its siblings."""
    topic = await topic_service.reorder_topic(db, topic_id, data.new_sort_order)
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")
    return topic
