import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import ConceptGraph from "../components/graph/ConceptGraph";
import { fetchGraph } from "../api/graph";
import apiClient from "../api/client";
import type { Topic } from "../types";

export default function KnowledgeGraphPage() {
  const { topicId } = useParams<{ topicId: string }>();
  const navigate = useNavigate();

  const { data: topic } = useQuery({
    queryKey: ["topic", topicId],
    queryFn: async () => {
      const { data } = await apiClient.get<Topic>(`/topics/${topicId}`);
      return data;
    },
    enabled: !!topicId,
  });

  const { data: graph, isLoading } = useQuery({
    queryKey: ["graph", topicId],
    queryFn: () => fetchGraph(topicId!),
    enabled: !!topicId,
  });

  return (
    <div className="flex h-full flex-col min-h-0">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-gray-800 px-4 py-3">
        <button
          onClick={() => navigate(`/topics/${topicId}`)}
          className="rounded p-1 text-gray-500 hover:text-gray-300"
        >
          <ArrowLeft size={16} />
        </button>
        <div>
          <h2 className="text-sm font-semibold text-gray-200">
            {topic?.name || "Knowledge Graph"}
          </h2>
          <p className="text-xs text-gray-500">
            {graph ? `${graph.nodes.length} concepts, ${graph.edges.length} relationships` : "Loading..."}
          </p>
        </div>
      </div>

      {/* Graph */}
      <div className="flex-1">
        {isLoading ? (
          <div className="flex h-full items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
          </div>
        ) : graph ? (
          <ConceptGraph
            nodes={graph.nodes}
            edges={graph.edges}
            topicId={topicId!}
          />
        ) : null}
      </div>
    </div>
  );
}
