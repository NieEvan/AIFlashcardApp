"""Wiki routes — read wiki pages, index, log, search."""

from pathlib import Path
from fastapi import APIRouter, HTTPException
from app.config import settings

router = APIRouter(prefix="/api/v1/wiki", tags=["wiki"])

WIKI = settings.wiki_path_abs


@router.get("/page/{path:path}")
async def get_wiki_page(path: str):
    """Read a wiki markdown page by its relative path."""
    file_path = (WIKI / path).resolve()

    # Security: ensure the resolved path is within the wiki directory
    if not str(file_path).startswith(str(WIKI.resolve())):
        raise HTTPException(status_code=403, detail="Access denied")

    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Page not found")

    content = file_path.read_text(encoding="utf-8")
    return {"path": path, "content": content}


@router.get("/index")
async def get_index():
    """Get wiki/index.md content."""
    index_path = WIKI / "index.md"
    if not index_path.exists():
        return {"content": "# Wiki Index\n\nNo pages yet."}
    return {"content": index_path.read_text(encoding="utf-8")}


@router.get("/log")
async def get_log():
    """Get wiki/log.md content."""
    log_path = WIKI / "log.md"
    if not log_path.exists():
        return {"content": "# Wiki Log\n\nNo entries yet."}
    return {"content": log_path.read_text(encoding="utf-8")}


@router.get("/search")
async def search_wiki(q: str = ""):
    """Full-text search across wiki markdown files."""
    if not q or len(q) < 2:
        return {"results": []}

    results = []
    for md_file in WIKI.rglob("*.md"):
        try:
            content = md_file.read_text(encoding="utf-8")
            if q.lower() in content.lower():
                # Find the matching line for context
                for i, line in enumerate(content.split("\n")):
                    if q.lower() in line.lower():
                        rel_path = str(md_file.relative_to(WIKI))
                        results.append({
                            "path": rel_path,
                            "snippet": line.strip()[:200],
                            "line": i + 1,
                        })
                        break
        except Exception:
            continue

    return {"results": results[:20]}
