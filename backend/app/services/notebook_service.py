"""Notebook service — CRUD for top-level notebook containers."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.notebook import Notebook


async def list_notebooks(db: AsyncSession) -> list[Notebook]:
    result = await db.execute(
        select(Notebook).order_by(Notebook.sort_order, Notebook.name)
    )
    return list(result.scalars().all())


async def get_notebook(db: AsyncSession, notebook_id: str) -> Notebook | None:
    result = await db.execute(select(Notebook).where(Notebook.id == notebook_id))
    return result.scalar_one_or_none()


async def create_notebook(
    db: AsyncSession,
    name: str,
    description: str = "",
    icon: str = "📓",
) -> Notebook:
    result = await db.execute(
        select(Notebook.sort_order)
        .order_by(Notebook.sort_order.desc())
        .limit(1)
    )
    max_order = result.scalar_one_or_none()
    notebook = Notebook(
        name=name,
        description=description,
        icon=icon,
        sort_order=(max_order or 0) + 1,
    )
    db.add(notebook)
    await db.flush()
    await db.refresh(notebook)
    return notebook


async def update_notebook(
    db: AsyncSession,
    notebook_id: str,
    name: str | None = None,
    description: str | None = None,
    icon: str | None = None,
) -> Notebook | None:
    notebook = await get_notebook(db, notebook_id)
    if not notebook:
        return None
    if name is not None:
        notebook.name = name
    if description is not None:
        notebook.description = description
    if icon is not None:
        notebook.icon = icon
    await db.flush()
    await db.refresh(notebook)
    return notebook


async def delete_notebook(db: AsyncSession, notebook_id: str) -> bool:
    notebook = await get_notebook(db, notebook_id)
    if not notebook:
        return False
    # Topics will be cascade-deleted or set to null (ondelete="SET NULL")
    await db.delete(notebook)
    await db.flush()
    return True
