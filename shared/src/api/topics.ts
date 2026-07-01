import { api } from "./client";
import type { TopicTree, Topic } from "../types";

export async function fetchTopicTree(notebookId?: string): Promise<TopicTree[]> {
  const params = notebookId ? { notebook_id: notebookId } : undefined;
  return api.get<TopicTree[]>("/topics", params);
}

export async function createTopic(payload: {
  name: string;
  notebook_id?: string | null;
  parent_id?: string | null;
  description?: string;
  icon?: string;
}): Promise<Topic> {
  return api.post<Topic>("/topics", payload);
}

export async function updateTopic(
  id: string,
  payload: {
    name?: string;
    notebook_id?: string | null;
    parent_id?: string | null;
    description?: string;
    icon?: string;
  }
): Promise<Topic> {
  return api.put<Topic>(`/topics/${id}`, payload);
}

export async function deleteTopic(id: string): Promise<void> {
  await api.delete(`/topics/${id}`);
}
