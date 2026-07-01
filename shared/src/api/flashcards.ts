import { api } from "./client";
import type { Flashcard } from "../types";

export async function fetchFlashcards(topicId: string): Promise<Flashcard[]> {
  return api.get<Flashcard[]>(`/topics/${topicId}/flashcards`);
}

export async function createFlashcard(
  topicId: string,
  front: string,
  back: string,
  conceptId?: string
): Promise<Flashcard> {
  return api.post<Flashcard>(`/topics/${topicId}/flashcards`, {
    front,
    back,
    concept_id: conceptId || null,
  });
}

export async function updateFlashcard(
  id: string,
  front?: string,
  back?: string
): Promise<Flashcard> {
  return api.put<Flashcard>(`/flashcards/${id}`, { front, back });
}

export async function deleteFlashcard(id: string): Promise<void> {
  await api.delete(`/flashcards/${id}`);
}
