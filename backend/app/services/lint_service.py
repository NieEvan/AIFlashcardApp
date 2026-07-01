"""Lint service — AI health-checks the wiki for issues."""

import json
from datetime import datetime
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.ai.client import deepseek
from app.config import settings
from app.models.review import ReviewItem

LINT_PROMPT = """You are a knowledge-base auditor. Read the following wiki content and identify issues.

Output a JSON object:
{
  "findings": [
    {
      "severity": "high" | "medium" | "low",
      "category": "contradiction" | "stale_claim" | "orphan" | "missing_crossref" | "review_gap" | "structure",
      "title": "Short title of the issue",
      "description": "Detailed explanation",
      "affected_pages": ["path/to/page1.md"],
      "suggested_fix": "What should be done to fix this"
    }
  ],
  "summary": "Overall health assessment in 1-2 sentences"
}

CATEGORIES:
- contradiction: Two pages make conflicting claims
- stale_claim: A claim that newer sources may have superseded
- orphan: A page with no inbound links from other pages
- missing_crossref: A concept mentioned but not linked to its page
- review_gap: Concepts that haven't been reviewed recently
- structure: Issues with page organization or naming
"""


async def run_lint(db: AsyncSession | None = None) -> dict:
    """Run a full lint pass on the wiki.

    Reads all markdown files, sends them to the AI for analysis,
    and returns structured findings.
    """
    wiki_path = settings.wiki_path_abs

    # Collect all markdown files
    pages: dict[str, str] = {}
    for md_file in sorted(wiki_path.rglob("*.md")):
        if md_file.name in ("index.md", "log.md", "SCHEMA.md"):
            continue
        try:
            content = md_file.read_text(encoding="utf-8")
            rel_path = str(md_file.relative_to(wiki_path))
            pages[rel_path] = content
        except Exception:
            continue

    if not pages:
        return {"findings": [], "summary": "No wiki pages to lint."}

    # Build context for AI
    pages_text = "\n\n---\n\n".join(
        f"### {path}\n{content[:800]}"
        for path, content in list(pages.items())[:20]  # Limit to avoid token overflow
    )

    # Add review gap detection from DB if available
    review_gaps = []
    if db:
        try:
            cutoff = datetime.utcnow()
            result = await db.execute(
                select(ReviewItem).where(
                    ReviewItem.next_review_at <= cutoff,
                    ReviewItem.is_suspended == 0,
                )
            )
            overdue = len(result.scalars().all())
            if overdue > 0:
                review_gaps.append({
                    "type": "review_gap",
                    "detail": f"{overdue} review items are overdue for spaced repetition testing.",
                })
        except Exception:
            pass

    review_context = ""
    if review_gaps:
        review_context = "\n\nAdditional system-detected issues:\n" + json.dumps(review_gaps, ensure_ascii=False)

    try:
        result = await deepseek.chat_complete_json(
            [
                {"role": "system", "content": LINT_PROMPT},
                {"role": "user", "content": f"Wiki pages:\n{pages_text}{review_context}"},
            ],
            temperature=0.3,
        )
    except Exception:
        return {
            "findings": review_gaps,
            "summary": "AI lint unavailable (API error). System-detected issues shown.",
        }

    findings = result.get("findings", [])
    summary = result.get("summary", "Lint complete.")

    # Append system-detected review gaps
    for gap in review_gaps:
        findings.append({
            "severity": "medium",
            "category": "review_gap",
            "title": "Review items overdue",
            "description": gap["detail"],
            "affected_pages": [],
            "suggested_fix": "Start a review session to catch up on overdue items.",
        })

    return {"findings": findings, "summary": summary, "pages_analyzed": len(pages)}
