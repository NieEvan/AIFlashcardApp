import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { X, BookOpen, Layers, ExternalLink } from "lucide-react";
import { fetchConcept } from "../../api/concepts";
import { fetchFlashcards } from "../../api/flashcards";
import type { GraphNode } from "../../api/graph";
import type { Concept, Flashcard } from "../../types";

interface NodeDetailPanelProps {
  node: GraphNode;
  topicId: string;
  onClose: () => void;
}

export default function NodeDetailPanel({
  node,
  topicId,
  onClose,
}: NodeDetailPanelProps) {
  const navigate = useNavigate();

  const { data: concept } = useQuery<Concept>({
    queryKey: ["concept", node.id],
    queryFn: () => fetchConcept(node.id),
  });

  const { data: flashcards } = useQuery<Flashcard[]>({
    queryKey: ["flashcards", topicId],
    queryFn: () => fetchFlashcards(topicId),
    enabled: !!topicId,
  });

  const conceptFlashcards = flashcards?.filter(
    (f) => f.concept_id === node.id
  );

  return (
    <div className="absolute right-0 top-0 z-20 h-full w-80 overflow-y-auto border-l border-gray-700 bg-gray-900 shadow-2xl">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-gray-800 p-4">
        <h3 className="text-sm font-semibold text-gray-200">{node.name}</h3>
        <button
          onClick={onClose}
          className="rounded p-1 text-gray-500 hover:text-gray-300"
        >
          <X size={16} />
        </button>
      </div>

      {/* Content */}
      <div className="space-y-4 p-4">
        <div>
          <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-500">
            Definition
          </h4>
          <p className="text-sm text-gray-300">
            {node.definition || concept?.definition || "No definition."}
          </p>
        </div>

        {concept?.content && (
          <div>
            <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-500">
              Details
            </h4>
            <p className="text-sm text-gray-400">{concept.content}</p>
          </div>
        )}

        {conceptFlashcards && conceptFlashcards.length > 0 && (
          <div>
            <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-500">
              Flashcards ({conceptFlashcards.length})
            </h4>
            {conceptFlashcards.map((f) => (
              <div
                key={f.id}
                className="mb-2 rounded-xl border border-gray-700 bg-gray-800/50 p-3"
              >
                <p className="text-xs font-medium text-gray-300">{f.front}</p>
                <p className="mt-1 text-xs text-gray-500">{f.back}</p>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-2 border-t border-gray-800 pt-3">
          <button
            onClick={() => {
              navigate(`/flashcards/${topicId}`);
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-lg border border-gray-700 px-3 py-2 text-xs text-gray-300 hover:bg-gray-800"
          >
            <Layers size={14} />
            View all flashcards
            <ExternalLink size={12} className="ml-auto text-gray-600" />
          </button>
          <button
            onClick={() => {
              navigate(`/notebook/${topicId}`);
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-lg border border-gray-700 px-3 py-2 text-xs text-gray-300 hover:bg-gray-800"
          >
            <BookOpen size={14} />
            View in notebook
            <ExternalLink size={12} className="ml-auto text-gray-600" />
          </button>
        </div>
      </div>
    </div>
  );
}
