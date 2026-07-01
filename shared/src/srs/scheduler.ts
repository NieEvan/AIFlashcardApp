/**
 * FSRS v4/v5 wrapper — TypeScript port of backend/app/srs/scheduler.py.
 *
 * Uses the `ts-fsrs` v4 library (official TypeScript port of py-fsrs).
 * Provides identical scheduling logic for offline-first iOS use.
 *
 * NOTE: ts-fsrs v4 uses the FSRS-5 algorithm by default. The Card is a plain
 * interface (not a class), so serialization uses JSON.stringify/parse directly
 * rather than .to_dict()/.from_dict().
 *
 * If ts-fsrs produces different results than Python fsrs v5.x on the same
 * inputs, the app should fall back to calling the backend when online.
 */

import { fsrs, createEmptyCard, Rating, State, Grades } from "ts-fsrs";
import type { Card, Grade, RecordLogItem } from "ts-fsrs";

// ── Re-export for external use ─────────────────────────────────
export { Rating, State };

// ── Fixed-interval overrides (same as Python backend) ──────────

const FIXED_INTERVALS_MINUTES: Record<number, number> = {
  1: 0, // Again   → immediate re-review
  2: 12 * 60, // Hard    → 12 hours
  3: 24 * 60, // Good    → 1 day
  4: 4 * 24 * 60, // Easy    → 4 days
};

// ── Global scheduler instance ──────────────────────────────────

let _scheduler: ReturnType<typeof fsrs> | null = null;

function getScheduler(): ReturnType<typeof fsrs> {
  if (!_scheduler) {
    _scheduler = fsrs({ maximum_interval: 365 });
  }
  return _scheduler;
}

// ── State helpers ──────────────────────────────────────────────

/**
 * Return the default FSRS state as a serializable object.
 *
 * In ts-fsrs v4, Card is a plain interface. We JSON-serialize it directly
 * to match the Python backend's card.to_dict() / card.from_dict() pattern.
 */
export function getDefaultFSRSState(): Record<string, unknown> {
  const card = createEmptyCard(new Date());
  return JSON.parse(JSON.stringify(card)) as Record<string, unknown>;
}

/**
 * Create initial ReviewItem fields for a newly-created flashcard.
 *
 * First review is immediately due (matches Python `create_initial_review_item`).
 */
export function createInitialReviewState(): {
  fsrsState: Record<string, unknown>;
  nextReviewAt: string;
} {
  return {
    fsrsState: getDefaultFSRSState(),
    nextReviewAt: new Date().toISOString(),
  };
}

// ── v4 → v5 migration (matches Python `_migrate_state`) ────────

function migrateState(
  stateDict: Record<string, unknown>,
  nextReviewAtStr: string
): Card {
  // v5 (Python fsrs v5) format has "card_id" key — ts-fsrs v4 does not use it
  if ("card_id" in stateDict) {
    // This is a Python v5 state dict — convert to ts-fsrs Card shape
    // The python dict may have "card_id", "state", "step", "stability", "difficulty", "due", "last_review"
    const dueStr = (stateDict.due as string) || nextReviewAtStr;
    const lastReviewStr = stateDict.last_review as string | null;

    return {
      due: new Date(dueStr),
      stability: (stateDict.stability as number) ?? 0,
      difficulty: (stateDict.difficulty as number) ?? 0,
      elapsed_days: 0,
      scheduled_days: 0,
      reps: 0,
      lapses: 0,
      state: mapPythonState(stateDict.state as number),
      last_review: lastReviewStr ? new Date(lastReviewStr) : undefined,
    };
  }

  // ts-fsrs v4 state dict — already has the right shape, parse dates
  const card = stateDict as unknown as Card;
  return {
    ...card,
    due: card.due ? new Date(card.due) : new Date(nextReviewAtStr),
    last_review: card.last_review ? new Date(card.last_review) : undefined,
  };
}

/** Map Python fsrs v5 State values to ts-fsrs v4 State enum. */
function mapPythonState(pyState: number | undefined): State {
  // Python v5: Learning=1, Review=2, Relearning=3
  // ts-fsrs v4: New=0, Learning=1, Review=2, Relearning=3
  if (pyState === undefined || pyState === 0) return State.New;
  if (pyState === 1) return State.Learning;
  if (pyState === 2) return State.Review;
  if (pyState === 3) return State.Relearning;
  return State.New;
}

// ── Review processing ──────────────────────────────────────────

/**
 * Process a review response and return updated FSRS state.
 *
 * Matches Python `process_review()` exactly.
 *
 * @param fsrsStateJson  JSON string of the current FSRS state.
 * @param nextReviewAt   Current next_review_at (for date parsing).
 * @param totalReviews   Current total_reviews count.
 * @param totalLapses    Current total_lapses count.
 * @param rating         FSRS rating (1=Again, 2=Hard, 3=Good, 4=Easy).
 */
export function processReview(
  fsrsStateJson: string,
  nextReviewAt: string,
  totalReviews: number,
  totalLapses: number,
  rating: number
): {
  fsrsState: string;
  nextReviewAt: string;
  totalReviews: number;
  totalLapses: number;
} {
  // Parse stored state
  const stateDict = JSON.parse(fsrsStateJson) as Record<string, unknown>;
  const card = migrateState(stateDict, nextReviewAt);

  // Convert 1-4 rating to FSRS Grade (Rating enum)
  const gradeMap: Record<number, Grade> = {
    1: Rating.Again as Grade,
    2: Rating.Hard as Grade,
    3: Rating.Good as Grade,
    4: Rating.Easy as Grade,
  };
  const grade = gradeMap[rating] ?? (Rating.Good as Grade);

  const now = new Date();
  const scheduler = getScheduler();

  // Process the review with the specified grade
  const result = scheduler.next(card, now, grade) as RecordLogItem;
  const updatedCard = result.card;

  // Override due date with fixed interval for predictable scheduling
  const intervalMinutes = FIXED_INTERVALS_MINUTES[rating];
  let due: Date;
  if (intervalMinutes !== undefined) {
    due = new Date(now.getTime() + intervalMinutes * 60 * 1000);
  } else {
    due =
      updatedCard.due instanceof Date
        ? updatedCard.due
        : new Date(updatedCard.due as unknown as string);
  }

  // Serialize updated card as JSON (ts-fsrs v4 cards are plain objects)
  const cleanState = JSON.parse(JSON.stringify(updatedCard)) as Record<
    string,
    unknown
  >;

  return {
    fsrsState: JSON.stringify(cleanState),
    nextReviewAt: due.toISOString(),
    totalReviews: (totalReviews || 0) + 1,
    totalLapses: (totalLapses || 0) + (rating === 1 ? 1 : 0),
  };
}

// ── Rating helpers ─────────────────────────────────────────────

/**
 * Map correctness + confidence to a 1-4 FSRS rating.
 *
 * Matches Python `rating_from_correctness()`.
 */
export function ratingFromCorrectness(
  isCorrect: boolean,
  confidence = 0.5
): 1 | 2 | 3 | 4 {
  if (!isCorrect) return 1;
  if (confidence >= 0.8) return 4;
  if (confidence >= 0.5) return 3;
  return 2;
}
