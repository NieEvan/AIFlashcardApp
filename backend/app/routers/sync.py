"""Export / Import routes."""

import json
from datetime import datetime
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db, engine

router = APIRouter(prefix="/api/v1/sync", tags=["sync"])


EXPORT_TABLES = [
    "notebooks", "topics", "concepts", "concept_relationships",
    "learning_sessions", "learning_cards", "flashcards",
    "review_items", "review_sessions", "review_answers",
    "notifications", "user_preferences",
]


@router.post("/export")
async def export_data(db: AsyncSession = Depends(get_db)):
    """Export all data as a JSON file."""
    export = {
        "version": "0.1.0",
        "exported_at": datetime.utcnow().isoformat(),
        "tables": {},
    }

    for table_name in EXPORT_TABLES:
        result = await db.execute(text(f"SELECT * FROM {table_name}"))
        rows = result.fetchall()
        columns = result.keys()
        export["tables"][table_name] = [
            {col: _serialize(row[i]) for i, col in enumerate(columns)}
            for row in rows
        ]

    return export


def _serialize(value):
    if isinstance(value, datetime):
        return value.isoformat()
    return value


@router.post("/import")
async def import_data(data: dict, db: AsyncSession = Depends(get_db)):
    """Import data from a JSON export. Merges into existing data."""
    tables = data.get("tables", {})
    imported = {}

    for table_name, rows in tables.items():
        if not rows:
            continue
        count = 0
        for row in rows:
            try:
                columns = ", ".join(row.keys())
                placeholders = ", ".join(f":{k}" for k in row.keys())
                stmt = text(
                    f"INSERT OR IGNORE INTO {table_name} ({columns}) VALUES ({placeholders})"
                )
                await db.execute(stmt, row)
                count += 1
            except Exception:
                continue
        imported[table_name] = count

    await db.commit()
    return {"imported": imported}
