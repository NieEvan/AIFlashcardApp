"""Lint routes — AI wiki health checks."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.services import lint_service

router = APIRouter(prefix="/api/v1/lint", tags=["lint"])


@router.post("/run")
async def run_lint(db: AsyncSession = Depends(get_db)):
    """Run a lint pass on the wiki. Returns findings."""
    result = await lint_service.run_lint(db)
    return result
