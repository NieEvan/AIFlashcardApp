import { api } from "./client";
import type { Notebook } from "../types";

export async function fetchNotebooks(): Promise<Notebook[]> {
  return api.get<Notebook[]>("/notebooks");
}

export async function createNotebook(
  name: string,
  description?: string,
  icon?: string
): Promise<Notebook> {
  return api.post<Notebook>("/notebooks", {
    name,
    description: description || "",
    icon: icon || "📓",
  });
}

export async function updateNotebook(
  id: string,
  updates: { name?: string; description?: string; icon?: string }
): Promise<Notebook> {
  return api.put<Notebook>(`/notebooks/${id}`, updates);
}

export async function deleteNotebook(id: string): Promise<void> {
  await api.delete(`/notebooks/${id}`);
}
