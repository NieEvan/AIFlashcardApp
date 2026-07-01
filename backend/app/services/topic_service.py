"""Topic service — business logic for topic CRUD and tree operations."""

from sqlalchemy import select, update, delete
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.topic import Topic
from app.wiki.file_ops import delete_topic_dir


async def get_topic_tree(db: AsyncSession, notebook_id: str | None = None) -> list[dict]:
    """Return the full topic tree as nested dicts, optionally filtered by notebook."""
    query = select(Topic).order_by(Topic.sort_order, Topic.name)
    if notebook_id:
        query = query.where(Topic.notebook_id == notebook_id)
    else:
        # Include topics without a notebook (legacy/unassigned) when no filter
        pass

    result = await db.execute(query)
    all_topics = result.scalars().all()

    topic_map: dict[str, dict] = {}
    roots: list[dict] = []

    for t in all_topics:
        node = {
            "id": t.id,
            "notebook_id": t.notebook_id,
            "parent_id": t.parent_id,
            "name": t.name,
            "description": t.description,
            "icon": t.icon,
            "sort_order": t.sort_order,
            "children": [],
        }
        topic_map[t.id] = node

    for t in all_topics:
        node = topic_map[t.id]
        if t.parent_id and t.parent_id in topic_map:
            topic_map[t.parent_id]["children"].append(node)
        else:
            roots.append(node)

    return roots


async def get_topic(db: AsyncSession, topic_id: str) -> Topic | None:
    result = await db.execute(select(Topic).where(Topic.id == topic_id))
    return result.scalar_one_or_none()


async def create_topic(
    db: AsyncSession,
    name: str,
    parent_id: str | None = None,
    notebook_id: str | None = None,
    description: str = "",
    icon: str = "📘",
) -> Topic:
    topic = Topic(
        name=name,
        parent_id=parent_id,
        notebook_id=notebook_id,
        description=description,
        icon=icon,
    )

    # Build materialized path
    if parent_id:
        parent = await get_topic(db, parent_id)
        if parent:
            topic.path = parent.path  # parent.path already ends with parent_id/
        else:
            topic.path = ""
    else:
        topic.path = ""

    # Get max sort_order among siblings
    sibling_result = await db.execute(
        select(Topic.sort_order)
        .where(Topic.parent_id == parent_id)
        .order_by(Topic.sort_order.desc())
        .limit(1)
    )
    max_order = sibling_result.scalar_one_or_none()
    topic.sort_order = (max_order or 0) + 1

    db.add(topic)
    await db.flush()
    await db.refresh(topic)

    # Update path to include own ID
    topic.path = f"{topic.path}{topic.id}/"
    await db.flush()

    return topic


async def update_topic(db: AsyncSession, topic_id: str, **kwargs) -> Topic | None:
    topic = await get_topic(db, topic_id)
    if not topic:
        return None

    for key, value in kwargs.items():
        if value is not None and hasattr(topic, key):
            setattr(topic, key, value)

    # If parent changed, rebuild path
    if "parent_id" in kwargs and kwargs["parent_id"] is not None:
        new_parent = await get_topic(db, kwargs["parent_id"])
        if new_parent:
            old_path_prefix = topic.path
            new_path_prefix = new_parent.path
            topic.path = f"{new_path_prefix}{topic.id}/"

            # Update all children's paths
            children_result = await db.execute(
                select(Topic).where(Topic.path.like(f"{old_path_prefix}%"))
            )
            for child in children_result.scalars().all():
                child.path = child.path.replace(old_path_prefix, new_path_prefix)

    await db.flush()
    await db.refresh(topic)
    return topic


async def delete_topic(db: AsyncSession, topic_id: str) -> bool:
    """Delete a topic and all descendants. Also cleans up wiki files."""
    topic = await get_topic(db, topic_id)
    if not topic:
        return False

    topic_name = topic.name

    # Clean up wiki files for this topic
    try:
        delete_topic_dir(topic_name)
    except Exception:
        pass  # Wiki cleanup is best-effort; DB is authoritative

    await db.delete(topic)
    await db.flush()
    return True


async def reorder_topic(db: AsyncSession, topic_id: str, new_sort_order: int) -> Topic | None:
    topic = await get_topic(db, topic_id)
    if not topic:
        return None
    topic.sort_order = new_sort_order
    await db.flush()
    await db.refresh(topic)
    return topic


async def get_child_topics(db: AsyncSession, parent_id: str) -> list[Topic]:
    result = await db.execute(
        select(Topic)
        .where(Topic.parent_id == parent_id)
        .order_by(Topic.sort_order, Topic.name)
    )
    return list(result.scalars().all())
