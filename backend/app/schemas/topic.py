"""Pydantic schemas for Topic CRUD."""

from datetime import datetime
from pydantic import BaseModel, Field


class TopicCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    notebook_id: str | None = None
    parent_id: str | None = None
    description: str = ""
    icon: str = "📘"


class TopicUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=200)
    notebook_id: str | None = None
    parent_id: str | None = None
    description: str | None = None
    icon: str | None = None


class TopicReorder(BaseModel):
    new_sort_order: int


class TopicResponse(BaseModel):
    id: str
    notebook_id: str | None
    parent_id: str | None
    path: str
    name: str
    description: str
    icon: str
    sort_order: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class TopicTreeResponse(BaseModel):
    """A topic node with its children for tree rendering."""
    id: str
    notebook_id: str | None
    parent_id: str | None
    name: str
    description: str
    icon: str
    sort_order: int
    children: list["TopicTreeResponse"] = []

    model_config = {"from_attributes": True}
