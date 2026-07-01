"""Settings / user preferences routes."""

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models.user_preferences import UserPreference

router = APIRouter(prefix="/api/v1/settings", tags=["settings"])


class SetPreferenceRequest(BaseModel):
    key: str
    value: str


@router.get("")
async def get_all_preferences(db: AsyncSession = Depends(get_db)):
    """Get all user preferences as a dict."""
    result = await db.execute(select(UserPreference))
    prefs = result.scalars().all()
    return {p.key: p.value for p in prefs}


@router.put("/{key}")
async def set_preference(key: str, body: SetPreferenceRequest, db: AsyncSession = Depends(get_db)):
    """Set a single user preference."""
    result = await db.execute(
        select(UserPreference).where(UserPreference.key == key)
    )
    pref = result.scalar_one_or_none()
    if pref:
        pref.value = body.value
    else:
        pref = UserPreference(key=key, value=body.value)
        db.add(pref)
    await db.flush()
    return {"key": key, "value": body.value}
