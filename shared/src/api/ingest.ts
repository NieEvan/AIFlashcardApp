import { api } from "./client";

export interface SourceDoc {
  id: string;
  filename: string;
  topic_id: string | null;
  status: "pending" | "processing" | "processed" | "failed";
  contributed_page_paths: string[];
  created_at: string;
  processed_at: string | null;
}

export interface ProcessResult {
  source_id: string;
  filename: string;
  counts: {
    concepts: number;
    flashcards: number;
    relationships: number;
    review_items: number;
  };
  summary: string;
  wiki_updates: {
    new_pages: string[];
    update_pages: string[];
    contradictions: string[];
  };
  concepts_extracted: number;
  relationships_found: number;
}

export async function uploadSource(
  file: File,
  topicId?: string
): Promise<SourceDoc> {
  const form = new FormData();
  form.append("file", file);
  if (topicId) form.append("topic_id", topicId);

  return api.upload<SourceDoc>("/ingest/upload", form);
}

export async function processSource(
  sourceId: string
): Promise<ProcessResult> {
  return api.post<ProcessResult>(`/ingest/process/${sourceId}`);
}

export async function listSources(topicId?: string): Promise<SourceDoc[]> {
  return api.get<SourceDoc[]>("/ingest/sources", {
    ...(topicId ? { topic_id: topicId } : {}),
  });
}

export async function deleteSource(sourceId: string): Promise<void> {
  await api.delete(`/ingest/sources/${sourceId}`);
}
