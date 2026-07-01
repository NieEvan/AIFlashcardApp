"""Ingest routes — upload and process raw source files."""

import json
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.services import ingest_service

router = APIRouter(prefix="/api/v1/ingest", tags=["ingest"])


@router.post("/upload")
async def upload_source(
    file: UploadFile = File(...),
    topic_id: str | None = Form(None),
    db: AsyncSession = Depends(get_db),
):
    """Upload a source file to raw/."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename")

    content = await file.read()
    doc = await ingest_service.upload_source(
        db, file.filename, content, topic_id
    )

    return {
        "id": doc.id,
        "filename": doc.filename,
        "topic_id": doc.topic_id,
        "status": doc.status,
        "created_at": doc.created_at.isoformat(),
    }


@router.post("/process/{source_id}")
async def process_source(
    source_id: str,
    db: AsyncSession = Depends(get_db),
):
    """AI-process an uploaded source: extract concepts, write wiki pages."""
    try:
        result = await ingest_service.process_source(db, source_id)
        return result
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/sources")
async def list_sources(
    topic_id: str | None = Query(None),
    db: AsyncSession = Depends(get_db),
):
    """List uploaded source files, optionally filtered by topic."""
    sources = await ingest_service.list_sources(db, topic_id)
    return [
        {
            "id": s.id,
            "filename": s.filename,
            "topic_id": s.topic_id,
            "status": s.status,
            "contributed_page_paths": json.loads(s.contributed_page_paths) if s.contributed_page_paths else [],
            "created_at": s.created_at.isoformat(),
            "processed_at": s.processed_at.isoformat() if s.processed_at else None,
        }
        for s in sources
    ]


@router.get("/sources/{source_id}")
async def get_source(source_id: str, db: AsyncSession = Depends(get_db)):
    """Get details of a specific source."""
    sources = await ingest_service.list_sources(db)
    for s in sources:
        if s.id == source_id:
            return {
                "id": s.id,
                "filename": s.filename,
                "topic_id": s.topic_id,
                "status": s.status,
                "contributed_page_paths": json.loads(s.contributed_page_paths) if s.contributed_page_paths else [],
                "created_at": s.created_at.isoformat(),
                "processed_at": s.processed_at.isoformat() if s.processed_at else None,
            }
    raise HTTPException(status_code=404, detail="Source not found")


@router.delete("/sources/{source_id}", status_code=204)
async def delete_source(source_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a source file and its record."""
    deleted = await ingest_service.delete_source(db, source_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Source not found")
