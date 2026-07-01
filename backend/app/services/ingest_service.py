"""Ingest service — process raw source files into wiki knowledge."""

import json
import shutil
from datetime import datetime
from pathlib import Path
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import settings
from app.models.source_document import SourceDocument
from app.ai.client import deepseek
from app.services.learning_service import apply_card


INGEST_PROMPT = """You are maintaining a personal knowledge wiki. Read the following source document and extract structured knowledge from it.

The source may be a research paper, article, or lecture notes. Your job:

1. Extract ALL key concepts with clear definitions
2. Identify relationships between concepts
3. For EACH concept, generate a varied flashcard question (mix of definition, open-ended, and comparison questions)
4. Note any claims that might contradict existing knowledge (if existing wiki pages are provided)
5. Suggest which EXISTING wiki pages should be updated with new cross-references

{wiki_context}

Output a JSON object:

{
  "concepts": [
    {
      "name": "Concept Name",
      "definition": "Clear 1-2 sentence definition",
      "flashcard_question": "Varied question about this concept",
      "flashcard_answer": "Answer to the question"
    }
  ],
  "relationships": [
    {"source": "Concept A", "target": "Concept B", "description": "How these concepts connect"}
  ],
  "summary": "A 2-4 sentence summary of the source.",
  "wiki_updates": {
    "new_pages": ["Suggested wiki page paths for new concepts"],
    "update_pages": ["Existing pages that need cross-references added"],
    "contradictions": ["Any claims that conflict with existing wiki"]
  }
}
"""


def _build_wiki_context(topic_name: str | None) -> str:
    """Build wiki context for the ingest prompt."""
    wiki_path = settings.wiki_path_abs
    index_path = wiki_path / "index.md"

    if not index_path.exists():
        return "(No existing wiki to cross-reference.)"

    # Read index for overview
    index_content = index_path.read_text(encoding="utf-8")

    # If a topic is specified, include relevant concept pages
    topic_pages = ""
    if topic_name:
        from app.wiki.file_ops import slugify
        topic_slug = slugify(topic_name)
        topic_dir = wiki_path / "topics" / topic_slug
        if topic_dir.exists():
            overview = topic_dir / "_overview.md"
            if overview.exists():
                topic_pages += f"\n### Current wiki pages for {topic_name}:\n"
                topic_pages += overview.read_text(encoding="utf-8")[:2000]

    return f"""
EXISTING WIKI INDEX (use for cross-referencing):
{index_content[:3000]}
{topic_pages}
"""


async def upload_source(
    db: AsyncSession,
    filename: str,
    content: bytes,
    topic_id: str | None = None,
) -> SourceDocument:
    """Save an uploaded file to raw/ and create a database record."""
    raw_path = settings.raw_path_abs
    raw_path.mkdir(parents=True, exist_ok=True)

    # Ensure unique filename
    file_path = raw_path / filename
    counter = 1
    while file_path.exists():
        stem = Path(filename).stem
        suffix = Path(filename).suffix
        file_path = raw_path / f"{stem}_{counter}{suffix}"
        counter += 1

    file_path.write_bytes(content)

    doc = SourceDocument(
        filename=filename,
        file_path=str(file_path),
        topic_id=topic_id,
        status="pending",
    )
    db.add(doc)
    await db.flush()
    await db.refresh(doc)
    return doc


async def process_source(
    db: AsyncSession,
    source_id: str,
) -> dict:
    """Process a raw source: read file, AI extraction, wiki update.

    Returns a summary of what was created/updated.
    """
    # Get source record
    result = await db.execute(
        select(SourceDocument).where(SourceDocument.id == source_id)
    )
    source = result.scalar_one_or_none()
    if not source:
        raise ValueError(f"Source {source_id} not found")

    # Read the file
    file_path = Path(source.file_path)
    if not file_path.exists():
        raise ValueError(f"File not found: {file_path}")

    content = _read_file(file_path)

    # Get topic name for wiki context
    topic_name = None
    if source.topic_id:
        from app.models.topic import Topic
        topic_result = await db.execute(
            select(Topic).where(Topic.id == source.topic_id)
        )
        topic = topic_result.scalar_one_or_none()
        if topic:
            topic_name = topic.name

    # Build prompt with wiki context
    wiki_context = _build_wiki_context(topic_name)
    prompt = INGEST_PROMPT.replace("{wiki_context}", wiki_context)

    # AI extraction
    structured = await deepseek.chat_complete_json(
        [
            {"role": "system", "content": prompt},
            {"role": "user", "content": f"Source: {source.filename}\n\n{content[:15000]}"},
        ],
        temperature=0.3,
    )

    # Apply extracted knowledge
    wiki_updates = structured.get("wiki_updates", {})

    # Create concepts, flashcards, review_items via card application
    if source.topic_id and (structured.get("concepts") or structured.get("relationships")):
        from app.models.learning import LearningCard
        card = LearningCard(
            session_id="",  # ingest has no session
            topic_id=source.topic_id,
            title=f"Ingest: {source.filename}",
            structured_data=json.dumps({
                "concepts": structured.get("concepts", []),
                "relationships": structured.get("relationships", []),
                "summary": structured.get("summary", ""),
            }),
            message_count=0,
        )
        db.add(card)
        await db.flush()
        await db.refresh(card)

        counts = await apply_card(db, card)

        # Append to log
        from app.wiki.file_ops import append_log
        append_log(
            "ingest",
            f"{source.filename}: {counts['concepts']} concepts, "
            f"{counts['relationships']} relationships"
        )
    else:
        counts = {"concepts": 0, "flashcards": 0, "relationships": 0, "review_items": 0}

    # Mark as processed
    source.status = "processed"
    source.processed_at = datetime.utcnow()
    source.contributed_page_paths = json.dumps(
        wiki_updates.get("new_pages", []) + wiki_updates.get("update_pages", [])
    )
    await db.flush()

    return {
        "source_id": source_id,
        "filename": source.filename,
        "counts": counts,
        "summary": structured.get("summary", ""),
        "wiki_updates": wiki_updates,
        "concepts_extracted": len(structured.get("concepts", [])),
        "relationships_found": len(structured.get("relationships", [])),
    }


async def list_sources(db: AsyncSession, topic_id: str | None = None) -> list[SourceDocument]:
    stmt = select(SourceDocument).order_by(SourceDocument.created_at.desc())
    if topic_id:
        stmt = stmt.where(SourceDocument.topic_id == topic_id)
    result = await db.execute(stmt)
    return list(result.scalars().all())


async def delete_source(db: AsyncSession, source_id: str) -> bool:
    result = await db.execute(
        select(SourceDocument).where(SourceDocument.id == source_id)
    )
    source = result.scalar_one_or_none()
    if not source:
        return False
    # Delete file from disk
    try:
        Path(source.file_path).unlink(missing_ok=True)
    except Exception:
        pass
    await db.delete(source)
    await db.flush()
    return True


def _read_file(file_path: Path) -> str:
    """Read file content as text. Supports .txt and .md."""
    suffix = file_path.suffix.lower()
    if suffix in (".txt", ".md", ".py", ".json", ".yaml", ".yml", ".csv"):
        return file_path.read_text(encoding="utf-8", errors="replace")
    elif suffix == ".pdf":
        try:
            import pypdf
            reader = pypdf.PdfReader(str(file_path))
            return "\n\n".join(
                page.extract_text() or "" for page in reader.pages
            )
        except ImportError:
            return f"[PDF file: {file_path.name}. Install pypdf to read PDFs.]"
    else:
        return f"[Unsupported file type: {suffix}. File is at {file_path}]"
