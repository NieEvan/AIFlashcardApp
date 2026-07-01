"""Graph routes — concept relationship graph and AI generation."""

import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models.concept import Concept, ConceptRelationship
from app.models.topic import Topic
from app.ai.client import deepseek

router = APIRouter(prefix="/api/v1", tags=["graph"])


@router.get("/topics/{topic_id}/graph")
async def get_graph(topic_id: str, db: AsyncSession = Depends(get_db)):
    """Return nodes and edges for the topic's concept graph.

    Includes all concepts in the topic subtree.
    """
    # Get the topic and its descendants
    topic_result = await db.execute(select(Topic).where(Topic.id == topic_id))
    topic = topic_result.scalar_one_or_none()
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")

    # Get all concepts in this topic's subtree
    concepts_result = await db.execute(
        select(Concept).where(
            Concept.topic_id.in_(
                select(Topic.id).where(Topic.path.like(f"{topic.path}%"))
            )
        )
    )
    concepts = concepts_result.scalars().all()
    concept_ids = {c.id for c in concepts}

    # Get relationships between these concepts
    nodes = [
        {
            "id": c.id,
            "name": c.name,
            "definition": c.definition[:150] if c.definition else "",
            "topic_id": c.topic_id,
        }
        for c in concepts
    ]

    if not nodes:
        return {"nodes": [], "edges": []}

    # Get relationships where both ends are in our concept set
    node_ids = [n["id"] for n in nodes]
    rels_result = await db.execute(
        select(ConceptRelationship).where(
            ConceptRelationship.source_concept_id.in_(node_ids),
            ConceptRelationship.target_concept_id.in_(node_ids),
        )
    )
    relationships = rels_result.scalars().all()

    edges = [
        {
            "id": r.id,
            "source": r.source_concept_id,
            "target": r.target_concept_id,
            "description": r.description,
        }
        for r in relationships
    ]

    return {"nodes": nodes, "edges": edges}


GRAPH_GENERATION_PROMPT = """You are analyzing a set of concepts from a knowledge base. Given the list of concepts below, identify meaningful connections between pairs of concepts.

Output a JSON array of relationships:
[
  {"source": "Concept Name A", "target": "Concept Name B", "description": "How these concepts connect"}
]

Only include connections that are genuinely meaningful. Do not fabricate connections. It's OK to return an empty array if no meaningful connections exist."""


@router.post("/topics/{topic_id}/graph/generate")
async def generate_graph(topic_id: str, db: AsyncSession = Depends(get_db)):
    """AI-generate missing relationships for a topic's concepts."""
    topic_result = await db.execute(select(Topic).where(Topic.id == topic_id))
    topic = topic_result.scalar_one_or_none()
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")

    # Get concepts in this topic subtree
    concepts_result = await db.execute(
        select(Concept).where(
            Concept.topic_id.in_(
                select(Topic.id).where(Topic.path.like(f"{topic.path}%"))
            )
        )
    )
    concepts = concepts_result.scalars().all()

    if len(concepts) < 2:
        return {"nodes": [], "edges": [], "generated": 0}

    concept_list = [{"name": c.name, "definition": c.definition} for c in concepts]

    # Ask AI to suggest relationships
    result = await deepseek.chat_complete_json(
        [
            {"role": "system", "content": GRAPH_GENERATION_PROMPT},
            {"role": "user", "content": json.dumps(concept_list, ensure_ascii=False)},
        ],
        temperature=0.3,
    )

    # result should be a list of relationship dicts
    suggestions = result if isinstance(result, list) else result.get("relationships", [])

    # Create name -> concept mapping
    name_to_concept = {c.name.lower(): c for c in concepts}

    created = 0
    for rel in suggestions:
        src_name = rel.get("source", "").lower()
        tgt_name = rel.get("target", "").lower()
        src = name_to_concept.get(src_name)
        tgt = name_to_concept.get(tgt_name)

        if src and tgt and src.id != tgt.id:
            # Check if already exists (unique on source+target)
            existing = await db.execute(
                select(ConceptRelationship).where(
                    ConceptRelationship.source_concept_id == src.id,
                    ConceptRelationship.target_concept_id == tgt.id,
                )
            )
            if existing.scalar_one_or_none():
                continue

            relationship = ConceptRelationship(
                source_concept_id=src.id,
                target_concept_id=tgt.id,
                relationship_type="related_to",
                description=rel.get("description", ""),
            )
            db.add(relationship)
            created += 1

    await db.flush()

    # Return the updated graph
    return await get_graph(topic_id, db)
