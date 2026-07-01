import { api } from "./client";

export interface FlashcardData {
  id: string;
  card_type: "basic" | "mcq" | "free_text" | "definition";
  front: string;
  back: string;
  options: Array<{ label: string; text: string; is_correct: boolean }> | null;
  correct_answer: string | null;
  explanation: string | null;
}

export interface DueItemsGroup {
  topic_id: string;
  topic_name: string;
  total: number;
  items: Array<{
    id: string;
    flashcard: FlashcardData | null;
    next_review_at: string;
    total_reviews: number;
  }>;
}

export interface DueItemsResponse {
  total_due: number;
  groups: DueItemsGroup[];
}

export interface ReviewItemData {
  id: string;
  topic_id: string;
  flashcard?: FlashcardData;
}

export interface ReviewSessionStart {
  session_id: string;
  total: number;
  items: ReviewItemData[];
}

export interface AnswerResult {
  is_correct: boolean;
  fsrs_rating: number;
  next_review_at: string;
  stability: number;
  difficulty: number;
  total_reviews: number;
}

export interface FreeTextGrade {
  is_correct: boolean;
  similarity: number;
  feedback: string;
}

export interface SessionStats {
  session_id: string;
  total: number;
  correct: number;
  accuracy: number;
  average_rating: number;
  completed_at: string;
}

export interface CalendarDay {
  date: string;
  count: number;
}

export interface CalendarResponse {
  today: string;
  overdue: number;
  calendar: CalendarDay[];
  max_count: number;
}

export async function fetchDueItems(
  windowMinutes = 120
): Promise<DueItemsResponse> {
  return api.get<DueItemsResponse>("/reviews/due", {
    window_minutes: windowMinutes,
    grouped: true,
  });
}

export async function startReviewSession(
  itemIds: string[]
): Promise<ReviewSessionStart> {
  return api.post<ReviewSessionStart>("/reviews/sessions", {
    item_ids: itemIds,
  });
}

export async function submitAnswer(
  sessionId: string,
  itemId: string,
  givenAnswer: string,
  isCorrect?: boolean,
  confidence?: number
): Promise<AnswerResult> {
  return api.post<AnswerResult>(`/reviews/sessions/${sessionId}/answers`, {
    item_id: itemId,
    given_answer: givenAnswer,
    is_correct: isCorrect,
    confidence: confidence ?? 0.5,
  });
}

export async function completeSession(
  sessionId: string
): Promise<SessionStats> {
  return api.post<SessionStats>(`/reviews/sessions/${sessionId}/complete`);
}

export async function gradeFreeText(
  itemId: string,
  flashcardId: string,
  givenAnswer: string
): Promise<FreeTextGrade> {
  return api.post<FreeTextGrade>("/reviews/grade-free-text", {
    item_id: itemId,
    flashcard_id: flashcardId,
    given_answer: givenAnswer,
  });
}

export async function fetchReviewHistory(
  limit = 20,
  offset = 0
): Promise<
  Array<{
    id: string;
    started_at: string;
    completed_at: string | null;
    total_items: number;
    correct_count: number;
    average_rating: number;
    status: string;
  }>
> {
  return api.get("/reviews/history", { limit, offset });
}

export async function fetchReviewCalendar(
  days = 90
): Promise<CalendarResponse> {
  return api.get<CalendarResponse>("/reviews/calendar", { days });
}
