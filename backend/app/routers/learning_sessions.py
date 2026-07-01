"""Learning session routes — chat streaming, card generation, card application."""

import json
import re
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.ai.client import deepseek
from app.services import learning_service


def _reformat_response(text: str) -> str:
    """Post-process AI response to convert prose lists into proper markdown.

    Handles:
      - "Term: explanation" -> "- **Term**: explanation"
      - "1) text" or bare numbered lines -> "1. text"
      - Consecutive similarly-structured lines -> bullet or numbered lists
    """
    lines = text.split('\n')
    result = []
    i = 0

    while i < len(lines):
        line = lines[i]
        stripped = line.strip()

        # Skip empty lines, headings, code blocks, existing bullets, existing numbered lists
        if (not stripped or stripped.startswith('#') or stripped.startswith('```')
                or stripped.startswith('- ') or stripped.startswith('* ')
                or re.match(r'^\d+\.\s', stripped)):
            result.append(line)
            i += 1
            continue

        # --- PATTERN 1: "Word/Phrase: rest" (e.g. "Simplicity: No complex...") ---
        colon_match = re.match(r'^([A-Z][a-zA-Z\s/-]{1,40}):\s+(.+)$', stripped)
        if colon_match:
            # Check if we have a cluster of these
            cluster = _find_cluster(lines, i, r'^[A-Z][a-zA-Z\s/-]{1,40}:\s+.+$')
            if cluster >= 2:
                for j in range(i, i + cluster):
                    m = re.match(r'^([A-Z][a-zA-Z\s/-]{1,40}):\s+(.+)$', lines[j].strip())
                    if m:
                        result.append(f'- **{m.group(1).strip()}**: {m.group(2).strip()}')
                i += cluster
                continue

        # --- PATTERN 2: "1) text" or "1- text" -> "1. text" ---
        num_match = re.match(r'^(\d+)[).\-]\s*(.+)$', stripped)
        if num_match:
            cluster = _find_cluster(lines, i, r'^\d+[).\-]\s+.+$')
            if cluster >= 2:
                for j in range(i, i + cluster):
                    m = re.match(r'^(\d+)[).\-]\s*(.+)$', lines[j].strip())
                    if m:
                        result.append(f'{m.group(1)}. {m.group(2).strip()}')
                i += cluster
                continue

        # --- PATTERN 3: Bare CAPITALIZED_WORD followed by explanation ---
        # e.g., "Collect data" then "Run the current policy..."
        # These are harder to detect, so only apply if 3+ short lines in a row
        if i + 2 < len(lines):
            lookahead = [lines[j].strip() for j in range(i, min(i + 5, len(lines)))
                         if lines[j].strip() and not lines[j].strip().startswith('#')]
            if len(lookahead) >= 3 and all(
                len(l) < 120 and (l[0].isupper() or l[0].isdigit())
                for l in lookahead
            ):
                # Likely a list — convert to bullets
                count = 0
                while i + count < len(lines):
                    s = lines[i + count].strip()
                    if not s or s.startswith('#') or s.startswith('```'):
                        break
                    if s.startswith('- ') or re.match(r'^\d+\.\s', s):
                        break
                    if len(s) > 120 and count > 0:
                        break
                    count += 1
                if count >= 3:
                    for j in range(i, i + count):
                        s = lines[j].strip()
                        if s:
                            result.append(f'- {s}')
                    i += count
                    continue

        result.append(line)
        i += 1

    return '\n'.join(result)


def _find_cluster(lines: list[str], start: int, pattern: str) -> int:
    """Count how many consecutive lines starting at `start` match the regex pattern."""
    count = 0
    pat = re.compile(pattern)
    for j in range(start, len(lines)):
        if pat.match(lines[j].strip()):
            count += 1
        else:
            break
    return count


async def _build_chat_wiki_context(topic_id: str, db) -> str:
    """Build wiki context for chat: what does the user already know about this topic?"""
    from app.config import settings
    from app.models.topic import Topic
    from sqlalchemy import select as _select

    wiki_path = settings.wiki_path_abs

    # Get topic name
    topic_result = await db.execute(_select(Topic).where(Topic.id == topic_id))
    topic = topic_result.scalar_one_or_none()
    if not topic:
        return ""

    # Check if wiki has an overview for this topic
    from app.wiki.file_ops import slugify
    topic_slug = slugify(topic.name)
    overview_path = wiki_path / "topics" / topic_slug / "_overview.md"

    if not overview_path.exists():
        return ""

    overview = overview_path.read_text(encoding="utf-8")[:2000]

    # Also read the first few concept pages for detail
    topic_dir = wiki_path / "topics" / topic_slug
    concept_context = ""
    concept_files = sorted(
        [f for f in topic_dir.glob("*.md") if f.name != "_overview.md"]
    )[:5]  # Max 5 concept pages
    for cf in concept_files:
        try:
            content = cf.read_text(encoding="utf-8")[:300]
            concept_context += f"\n- {cf.stem}: {content.split(chr(10))[0] if content else ''}"
        except Exception:
            pass

    return (
        f"USER'S EXISTING KNOWLEDGE (from their personal wiki):\n"
        f"{overview}\n"
        f"Key concepts: {concept_context}\n\n"
        f"Use this context to avoid re-teaching what they already know. "
        f"Reference their existing concepts by name when relevant. "
        f"Build on their knowledge rather than starting from scratch.\n"
    )


router = APIRouter(prefix="/api/v1", tags=["learning"])


# ── Request/Response Schemas ─────────────────────────────────────


class CreateSessionRequest(BaseModel):
    title: str = "New Learning Session"


class SendMessageRequest(BaseModel):
    content: str


class PinMessageRequest(BaseModel):
    message_index: int


class EditCardRequest(BaseModel):
    structured_data: dict


# ── Session CRUD ──────────────────────────────────────────────────


@router.post("/topics/{topic_id}/sessions")
async def create_session(topic_id: str, body: CreateSessionRequest, db: AsyncSession = Depends(get_db)):
    session = await learning_service.create_session(db, topic_id, body.title)
    return {
        "id": session.id,
        "topic_id": session.topic_id,
        "title": session.title,
        "messages": json.loads(session.messages),
        "status": session.status,
        "created_at": session.created_at.isoformat(),
        "updated_at": session.updated_at.isoformat(),
    }


@router.get("/topics/{topic_id}/sessions/current")
async def get_current_session(topic_id: str, db: AsyncSession = Depends(get_db)):
    """Get or create the single chat session for this topic."""
    session = await learning_service.get_or_create_session(db, topic_id)
    return {
        "id": session.id,
        "topic_id": session.topic_id,
        "title": session.title,
        "messages": json.loads(session.messages),
        "status": session.status,
        "created_at": session.created_at.isoformat(),
        "updated_at": session.updated_at.isoformat(),
    }


@router.get("/sessions/{session_id}")
async def get_session(session_id: str, db: AsyncSession = Depends(get_db)):
    session = await learning_service.get_session(db, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return {
        "id": session.id,
        "topic_id": session.topic_id,
        "title": session.title,
        "messages": json.loads(session.messages),
        "status": session.status,
        "created_at": session.created_at.isoformat(),
        "updated_at": session.updated_at.isoformat(),
    }


@router.get("/topics/{topic_id}/sessions")
async def list_sessions(topic_id: str, db: AsyncSession = Depends(get_db)):
    sessions = await learning_service.get_sessions_for_topic(db, topic_id)
    return [
        {
            "id": s.id,
            "topic_id": s.topic_id,
            "title": s.title,
            "message_count": len(json.loads(s.messages)),
            "status": s.status,
            "created_at": s.created_at.isoformat(),
            "updated_at": s.updated_at.isoformat(),
        }
        for s in sessions
    ]


@router.delete("/sessions/{session_id}", status_code=204)
async def delete_session(session_id: str, db: AsyncSession = Depends(get_db)):
    session = await learning_service.get_session(db, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    await db.delete(session)
    await db.flush()


# ── Chat (SSE Streaming) ──────────────────────────────────────────


@router.post("/sessions/{session_id}/messages")
async def send_message(session_id: str, body: SendMessageRequest, db: AsyncSession = Depends(get_db)):
    """Send a message and stream the AI response via SSE."""
    session = await learning_service.get_session(db, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    # Append user message and commit IMMEDIATELY so it survives even if stream fails
    await learning_service.append_message(db, session, "user", body.content)
    await db.commit()

    # Build conversation history for the AI
    messages = json.loads(session.messages)
    api_messages = [{"role": m["role"], "content": m["content"]} for m in messages]

    # Build wiki context: what does the user already know?
    wiki_context = await _build_chat_wiki_context(session.topic_id, db)

    # Prepend system message with wiki context
    api_messages.insert(0, {
        "role": "system",
        "content": (
            "You are a knowledgeable AI tutor. Build understanding from first principles.\n\n"
            + wiki_context +
            "\nFORMAT: Always use markdown. Lists MUST use - or 1. syntax. "
            "Key terms in **bold**. Math in $...$. "
            "Code blocks MUST include a language tag: ```python, ```pseudo, ```text, etc. "
            "Never use bare ``` without a language."
        ),
    })

    async def event_stream():
        full_response = ""
        try:
            async for token in deepseek.chat_stream(api_messages):
                full_response += token
                yield f"data: {json.dumps({'type': 'token', 'data': token})}\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'type': 'error', 'data': str(e)})}\n\n"
            return

        # Post-process
        full_response = _reformat_response(full_response)

        # Save assistant response using a FRESH DB session
        # (the original db session was committed and closed when StreamingResponse started)
        from app.database import async_session_factory
        async with async_session_factory() as save_db:
            save_session = await learning_service.get_session(save_db, session_id)
            if save_session:
                await learning_service.append_message(save_db, save_session, "assistant", full_response)
                await save_db.commit()

        yield f"data: {json.dumps({'type': 'done', 'data': {'message_index': len(messages) + 1}})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# ── Message Pinning ───────────────────────────────────────────────


@router.patch("/sessions/{session_id}/messages/{message_index}/pin")
async def pin_message(session_id: str, message_index: int, db: AsyncSession = Depends(get_db)):
    """Toggle the is_key_point flag on a message."""
    session = await learning_service.get_session(db, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    success = await learning_service.pin_message(db, session, message_index)
    if not success:
        raise HTTPException(status_code=400, detail="Invalid message index")

    return {"message_index": message_index, "success": True}


# ── Card Generation & Application ─────────────────────────────────


@router.post("/sessions/{session_id}/generate-card")
async def generate_card(session_id: str, db: AsyncSession = Depends(get_db)):
    """Run the 3-layer extraction pipeline: segment → review → extract."""
    session = await learning_service.get_session(db, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    messages = json.loads(session.messages)
    if len(messages) < 2:
        raise HTTPException(status_code=400, detail="Need at least 2 messages to generate a card")

    card, meta = await learning_service.generate_card(db, session)

    return {
        "card_id": card.id,
        "structured_data": json.loads(card.structured_data),
        "is_edited": bool(card.is_edited),
        "is_applied": bool(card.is_applied),
        "meta": meta,
    }


@router.get("/sessions/{session_id}/card")
async def get_card(session_id: str, db: AsyncSession = Depends(get_db)):
    """Get the latest card for a session."""
    card = await learning_service.get_card_for_session(db, session_id)
    if not card:
        raise HTTPException(status_code=404, detail="No card found for this session")
    return {
        "card_id": card.id,
        "structured_data": json.loads(card.structured_data),
        "is_edited": bool(card.is_edited),
        "is_applied": bool(card.is_applied),
    }


@router.put("/sessions/{session_id}/card")
async def update_card(session_id: str, body: EditCardRequest, db: AsyncSession = Depends(get_db)):
    """Save user edits to a card before applying."""
    card = await learning_service.get_card_for_session(db, session_id)
    if not card:
        raise HTTPException(status_code=404, detail="No card found for this session")

    card.structured_data = json.dumps(body.structured_data, ensure_ascii=False)
    card.is_edited = 1
    await db.flush()

    return {
        "card_id": card.id,
        "structured_data": body.structured_data,
        "is_edited": True,
        "is_applied": bool(card.is_applied),
    }


@router.post("/sessions/{session_id}/apply-card")
async def apply_card(session_id: str, body: EditCardRequest | None = None, db: AsyncSession = Depends(get_db)):
    """Persist the card: create concepts, relationships, and flashcards."""
    card = await learning_service.get_card_for_session(db, session_id)
    if not card:
        raise HTTPException(status_code=404, detail="No card found for this session")

    edited_data = body.structured_data if body else None
    counts = await learning_service.apply_card(db, card, edited_data=edited_data)

    return {"card_id": card.id, **counts}
