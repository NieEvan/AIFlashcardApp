import { api } from "./client";
import type { Concept } from "../types";

export async function fetchConcept(id: string): Promise<Concept> {
  return api.get<Concept>(`/concepts/${id}`);
}
