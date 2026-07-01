import { api } from "./client";

export async function fetchWikiPage(path: string): Promise<string> {
  const data = await api.get<{ content: string }>(`/wiki/page/${path}`);
  return data.content;
}

export async function fetchWikiIndex(): Promise<string> {
  const data = await api.get<{ content: string }>("/wiki/index");
  return data.content;
}

export async function fetchWikiLog(): Promise<string> {
  const data = await api.get<{ content: string }>("/wiki/log");
  return data.content;
}

export async function searchWiki(
  query: string
): Promise<Array<{ path: string; snippet: string; line: number }>> {
  const data = await api.get<{
    results: Array<{ path: string; snippet: string; line: number }>;
  }>("/wiki/search", { q: query });
  return data.results;
}
