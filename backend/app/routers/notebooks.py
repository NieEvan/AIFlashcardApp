"""Notebook routes — CRUD for top-level containers."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.services import notebook_service

router = APIRouter(prefix="/api/v1/notebooks", tags=["notebooks"])


class NotebookCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: str = ""
    icon: str = "📓"


class NotebookUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=200)
    description: str | None = None
    icon: str | None = None


@router.get("")
async def list_notebooks(db: AsyncSession = Depends(get_db)):
    notebooks = await notebook_service.list_notebooks(db)
    return [
        {
            "id": n.id,
            "name": n.name,
            "description": n.description,
            "icon": n.icon,
            "sort_order": n.sort_order,
            "created_at": n.created_at.isoformat(),
            "updated_at": n.updated_at.isoformat(),
        }
        for n in notebooks
    ]


@router.post("", status_code=201)
async def create_notebook(body: NotebookCreate, db: AsyncSession = Depends(get_db)):
    notebook = await notebook_service.create_notebook(
        db, name=body.name, description=body.description, icon=body.icon
    )
    return {
        "id": notebook.id,
        "name": notebook.name,
        "description": notebook.description,
        "icon": notebook.icon,
        "sort_order": notebook.sort_order,
    }


@router.put("/{notebook_id}")
async def update_notebook(notebook_id: str, body: NotebookUpdate, db: AsyncSession = Depends(get_db)):
    notebook = await notebook_service.update_notebook(
        db, notebook_id, name=body.name, description=body.description, icon=body.icon
    )
    if not notebook:
        raise HTTPException(status_code=404, detail="Notebook not found")
    return {"id": notebook.id, "name": notebook.name, "description": notebook.description, "icon": notebook.icon}


@router.delete("/{notebook_id}", status_code=204)
async def delete_notebook(notebook_id: str, db: AsyncSession = Depends(get_db)):
    deleted = await notebook_service.delete_notebook(db, notebook_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Notebook not found")
