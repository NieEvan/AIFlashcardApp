"""Learning service — session management, chat, card generation and application."""

import json
from datetime import datetime
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.learning import LearningSession, LearningCard
from app.models.concept import Concept, ConceptRelationship
from app.models.flashcard import Flashcard
from app.models.review import ReviewItem
from app.models.topic import Topic
from app.ai.client import deepseek
from app.wiki.file_ops import (
    write_concept_page,
    write_topic_overview,
    update_index,
    append_log,
    slugify,
)

# ── Session Management ──────────────────────────────────────────


async def create_session(db: AsyncSession, topic_id: str, title: str = "New Learning Session") -> LearningSession:
    session = LearningSession(topic_id=topic_id, title=title, messages="[]")
    db.add(session)
    await db.flush()
    await db.refresh(session)
    return session


async def get_or_create_session(db: AsyncSession, topic_id: str) -> LearningSession:
    """Get the most recent active session for a topic, or create one.
    Each topic has exactly one active chat session.
    """
    result = await db.execute(
        select(LearningSession)
        .where(LearningSession.topic_id == topic_id, LearningSession.status == "active")
        .order_by(LearningSession.updated_at.desc())
        .limit(1)
    )
    session = result.scalar_one_or_none()
    if session:
        return session
    return await create_session(db, topic_id, f"Learning Session")


async def get_session(db: AsyncSession, session_id: str) -> LearningSession | None:
    result = await db.execute(
        select(LearningSession).where(LearningSession.id == session_id)
    )
    return result.scalar_one_or_none()


async def get_sessions_for_topic(db: AsyncSession, topic_id: str) -> list[LearningSession]:
    result = await db.execute(
        select(LearningSession)
        .where(LearningSession.topic_id == topic_id)
        .order_by(LearningSession.updated_at.desc())
    )
    return list(result.scalars().all())


async def append_message(
    db: AsyncSession, session: LearningSession, role: str, content: str, is_key_point: bool = False
) -> None:
    messages = json.loads(session.messages)
    messages.append({
        "role": role,
        "content": content,
        "timestamp": datetime.utcnow().isoformat(),
        "is_key_point": is_key_point,
    })
    session.messages = json.dumps(messages, ensure_ascii=False)
    session.updated_at = datetime.utcnow()
    await db.flush()


async def pin_message(db: AsyncSession, session: LearningSession, message_index: int) -> bool:
    """Toggle the is_key_point flag on a specific message."""
    messages = json.loads(session.messages)
    if 0 <= message_index < len(messages):
        msg = messages[message_index]
        msg["is_key_point"] = not msg.get("is_key_point", False)
        session.messages = json.dumps(messages, ensure_ascii=False)
        await db.flush()
        return True
    return False


# ── Card Generation (single-pass extraction with noise filtering) ─


SINGLE_PASS_PROMPT = """Analyze the following learning conversation and extract structured knowledge from it.

IMPORTANT: The conversation contains a mix of core learning content AND tangential noise (clarifications, re-explanations, meta-discussion, off-topic questions). Your job is to FILTER OUT the noise and only extract actual concepts that were taught/learned.

User-pinned messages (is_key_point: true) are especially important — prioritize them.

For EACH concept, generate ONE flashcard. Distribute the flashcards across these card types:

- "basic": A simple question → answer flashcard. Use for straightforward Q&A.
- "definition": "What is [concept]?" → a clear 1-2 sentence definition.
- "mcq": A multiple-choice question with exactly 4 options (one correct, three plausible distractors). Include the correct_answer label.
- "free_text": An open-ended question that tests deeper understanding. Include a model answer (2-4 sentences).

RULES:
- Each concept set MUST include at least one "definition" card AND one "mcq" card.
- Do NOT make all cards the same type — mix them up.
- MCQ options must have distinct labels (A, B, C, D) with exactly one marked is_correct: true.
- Free-text model answers should be 2-4 sentences.
- If there is only 1 concept, generate a "definition" card for it.

Output a JSON object with this exact structure:

{
  "concepts": [
    {
      "name": "Concept Name",
      "definition": "Clear 1-2 sentence definition of the concept",
      "flashcard": {
        "card_type": "mcq",
        "front": "What is the primary purpose of self-attention in transformers?",
        "back": "The answer to the flashcard question",
        "options": [
          {"label": "A", "text": "To allow each token to attend to all other tokens", "is_correct": true},
          {"label": "B", "text": "To reduce the number of parameters", "is_correct": false},
          {"label": "C", "text": "To speed up matrix multiplication", "is_correct": false},
          {"label": "D", "text": "To normalize the output embeddings", "is_correct": false}
        ],
        "correct_answer": "A",
        "explanation": "Self-attention allows each token in the sequence to attend to every other token, capturing dependencies regardless of distance."
      }
    }
  ],
  "relationships": [
    {"source": "Concept A", "target": "Concept B", "description": "How these concepts connect"}
  ],
  "summary": "A 2-3 sentence summary of what was learned in this session."
}

CARD TYPE FIELD REFERENCE:
- "basic": front, back, explanation (optional)
- "definition": front (e.g. "What is X?"), back (definition), explanation (optional)
- "mcq": front (question), back (summary answer), options (array of {label, text, is_correct}), correct_answer (the label), explanation
- "free_text": front (question), back (model answer), correct_answer (same as back), explanation (optional)

IMPORTANT:
- Only extract concepts that were explicitly taught/learned in the conversation
- Do not fabricate concepts not present in the text
- Each concept name should be unique
- If no concepts were learned, return empty arrays"""


async def generate_card(db: AsyncSession, session: LearningSession) -> tuple[LearningCard, dict]:
    """Single-pass extraction: the AI filters noise AND extracts concepts in one call.

    Incremental: if a previous card exists, only processes new messages.
    Previous concepts are included as context to avoid duplicates.

    Returns (card, meta).
    """
    messages = json.loads(session.messages)

    # Find previous card to determine incremental range
    prev_card = await get_card_for_session(db, session.id)
    start_index = 0
    skipped_count = 0
    is_incremental = False
    existing_concepts: list[dict] = []

    if prev_card:
        start_index = prev_card.end_message_index + 1
        skipped_count = start_index
        is_incremental = skipped_count > 0
        prev_data = json.loads(prev_card.structured_data)
        existing_concepts = prev_data.get("concepts", [])

    if start_index >= len(messages):
        start_index = max(0, len(messages) - 4)
        is_incremental = False

    new_messages = messages[start_index:]

    # Build prompt with existing concepts as anti-duplicate context.
    # Include both concepts from the previous card AND all concepts from the DB.
    prompt = SINGLE_PASS_PROMPT
    anti_dup_names: set[str] = set()

    if existing_concepts:
        for ec in existing_concepts:
            anti_dup_names.add(ec.get("name", ""))
        prompt += (
            "\n\nALREADY EXTRACTED (do NOT re-extract these unless significantly new):\n"
            + json.dumps(existing_concepts, ensure_ascii=False, indent=2)
        )

    # Also fetch all concepts stored in the DB for this topic
    db_concepts_result = await db.execute(
        select(Concept).where(Concept.topic_id == session.topic_id)
    )
    db_concepts = db_concepts_result.scalars().all()
    new_db_names = {c.name for c in db_concepts} - anti_dup_names
    if new_db_names:
        prompt += (
            "\n\nALREADY IN KNOWLEDGE BASE (do NOT re-extract these concepts):\n"
            + ", ".join(sorted(new_db_names))
        )

    # Single AI call: filter noise + extract concepts
    conversation_text = json.dumps([
        {"index": i, "role": m["role"], "content": m["content"],
         "is_key_point": m.get("is_key_point", False)}
        for i, m in enumerate(new_messages)
    ], ensure_ascii=False, indent=2)

    structured = await deepseek.chat_complete_json([
        {"role": "system", "content": prompt},
        {"role": "user", "content": f"Conversation:\n{conversation_text}"},
    ])

    # Create card in DB
    card = LearningCard(
        session_id=session.id,
        topic_id=session.topic_id,
        title=f"Card: {session.title}{' (cont.)' if is_incremental else ''}",
        structured_data=json.dumps(structured, ensure_ascii=False),
        start_message_index=start_index,
        end_message_index=len(messages) - 1,
        message_count=len(messages),
    )
    db.add(card)
    await db.flush()
    await db.refresh(card)

    meta = {
        "start_index": start_index,
        "end_index": len(messages) - 1,
        "is_incremental": is_incremental,
        "skipped_count": skipped_count,
        "new_message_count": len(new_messages),
    }

    return card, meta


# ── Card Application ─────────────────────────────────────────────


async def apply_card(
    db: AsyncSession,
    card: LearningCard,
    edited_data: dict | None = None,
) -> dict:
    """Persist concepts, relationships, and flashcards from a card.

    Returns counts of created items.
    """
    data = edited_data or json.loads(card.structured_data)
    concepts_data = data.get("concepts", [])
    relationships_data = data.get("relationships", [])

    created_concepts: dict[str, Concept] = {}
    created_flashcards = 0
    created_relationships = 0
    created_review_items = 0

    # Resolve concept names → DB ids, reusing existing concepts to avoid duplicates
    for c in concepts_data:
        name = c["name"]
        # Check if this concept already exists for this topic
        existing_result = await db.execute(
            select(Concept).where(
                Concept.topic_id == card.topic_id,
                Concept.name == name,
            )
        )
        existing_concept = existing_result.scalar_one_or_none()

        if existing_concept:
            # Reuse existing concept — fill in missing definition/content if available
            concept = existing_concept
            updated = False
            if c.get("definition") and not concept.definition:
                concept.definition = c["definition"]
                updated = True
            if c.get("content") and not concept.content:
                concept.content = c["content"]
                updated = True
            if updated:
                await db.flush()
        else:
            # Create new concept
            concept = Concept(
                topic_id=card.topic_id,
                name=name,
                definition=c.get("definition", ""),
                content=c.get("content", ""),
                source_session_id=card.session_id,
            )
            db.add(concept)
            await db.flush()

        created_concepts[name] = concept

        # Only create flashcard + review item if the concept is genuinely new
        if not existing_concept:
            # New format: concept has a nested "flashcard" object
            fc_data = c.get("flashcard", {})
            card_type = fc_data.get("card_type", "definition")
            front = fc_data.get("front", f"What is {concept.name}?")
            back = fc_data.get("back", concept.definition)
            options = fc_data.get("options")
            correct_answer = fc_data.get("correct_answer")
            explanation = fc_data.get("explanation")

            # Fallback for old format (flat flashcard_question/flashcard_answer keys)
            if not fc_data:
                front = c.get("flashcard_question", f"What is {concept.name}?")
                back = c.get("flashcard_answer", concept.definition)

            flashcard = Flashcard(
                concept_id=concept.id,
                topic_id=card.topic_id,
                card_type=card_type,
                front=front,
                back=back,
                options=json.dumps(options) if options else None,
                correct_answer=correct_answer,
                explanation=explanation,
                source="ai_card",
            )
            db.add(flashcard)
            await db.flush()
            created_flashcards += 1

            from app.srs.scheduler import create_initial_review_item
            review_item = create_initial_review_item(
                flashcard_id=flashcard.id,
                topic_id=card.topic_id,
            )
            db.add(review_item)
            created_review_items += 1

    # Resolve relationship source/target: check created_concepts first, then DB
    async def resolve_concept(name: str) -> Concept | None:
        if name in created_concepts:
            return created_concepts[name]
        result = await db.execute(
            select(Concept).where(
                Concept.topic_id == card.topic_id,
                Concept.name == name,
            )
        )
        return result.scalar_one_or_none()

    # Create relationships (skip duplicates)
    for rel in relationships_data:
        source_name = rel.get("source", "")
        target_name = rel.get("target", "")

        source_concept = await resolve_concept(source_name)
        target_concept = await resolve_concept(target_name)

        if not source_concept or not target_concept:
            continue

        # Check for existing relationship (unique on source+target)
        existing_rel = await db.execute(
            select(ConceptRelationship).where(
                ConceptRelationship.source_concept_id == source_concept.id,
                ConceptRelationship.target_concept_id == target_concept.id,
            )
        )
        if existing_rel.scalar_one_or_none():
            continue  # Already exists, skip

        relationship = ConceptRelationship(
            source_concept_id=source_concept.id,
            target_concept_id=target_concept.id,
            relationship_type="related_to",
            description=rel.get("description", ""),
        )
        db.add(relationship)
        created_relationships += 1

    # 5. Write wiki markdown files
    topic_result = await db.execute(select(Topic).where(Topic.id == card.topic_id))
    topic = topic_result.scalar_one_or_none()
    topic_name = topic.name if topic else "Unknown Topic"
    topic_slug = slugify(topic_name)

    for c in concepts_data:
        page_path = write_concept_page(
            topic_slug=topic_slug,
            topic_name=topic_name,
            concept_name=c["name"],
            definition=c.get("definition", ""),
            content=c.get("content", ""),
        )
        rel_path = f"topics/{topic_slug}/{page_path.name}"
        update_index(topic_name, c["name"], rel_path, c.get("definition", "")[:100])

    # Write topic overview
    write_topic_overview(topic_slug, topic_name, concepts_data, data.get("summary", ""))

    # Append to log
    append_log("card_applied", f"{topic_name}: {len(concepts_data)} concepts, {len(relationships_data)} relationships")

    # 6. Mark card as applied
    card.is_applied = 1
    card.is_edited = 1 if edited_data else card.is_edited
    card.structured_data = json.dumps(data, ensure_ascii=False) if edited_data else card.structured_data
    await db.flush()

    return {
        "concepts": len(created_concepts),
        "flashcards": created_flashcards,
        "relationships": created_relationships,
        "review_items": created_review_items,
    }


async def get_card_for_session(db: AsyncSession, session_id: str) -> LearningCard | None:
    result = await db.execute(
        select(LearningCard)
        .where(LearningCard.session_id == session_id)
        .order_by(LearningCard.created_at.desc())
        .limit(1)
    )
    return result.scalar_one_or_none()
