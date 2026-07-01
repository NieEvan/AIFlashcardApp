import { api } from "./client";

export interface GraphNode {
  id: string;
  name: string;
  definition: string;
  topic_id: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  description: string;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export async function fetchGraph(topicId: string): Promise<GraphData> {
  return api.get<GraphData>(`/topics/${topicId}/graph`);
}

export async function generateGraph(topicId: string): Promise<GraphData> {
  return api.post<GraphData>(`/topics/${topicId}/graph/generate`);
}
