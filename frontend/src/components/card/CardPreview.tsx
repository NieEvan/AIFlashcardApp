import type { CardResponse } from "../../api/learning";

interface CardPreviewProps {
  card: CardResponse;
  onEdit: () => void;
  onApply: () => void;
  isApplying: boolean;
}

export default function CardPreview({
  card,
  onEdit,
  onApply,
  isApplying,
}: CardPreviewProps) {
  const { structured_data: data } = card;
  const concepts = data.concepts || [];
  const relationships = data.relationships || [];
  const summary = data.summary || "";

  return (
    <div className="space-y-4">
      {/* Summary */}
      {summary && (
        <div className="rounded-xl border border-gray-700 bg-[#1e1f22] p-3">
          <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-500">
            Summary
          </h4>
          <p className="text-sm text-gray-300">{summary}</p>
        </div>
      )}

      {/* Concepts */}
      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
          Concepts ({concepts.length})
        </h4>
        {concepts.length === 0 ? (
          <p className="text-sm text-gray-600">No concepts extracted.</p>
        ) : (
          <div className="space-y-2">
            {concepts.map((c, i) => (
              <div
                key={i}
                className="rounded-xl border border-gray-700 bg-[#1e1f22] p-3"
              >
                <h5 className="text-sm font-medium text-gray-200">{c.name}</h5>
                <p className="mt-0.5 text-xs text-gray-400">{c.definition}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Relationships */}
      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
          Relationships ({relationships.length})
        </h4>
        {relationships.length === 0 ? (
          <p className="text-sm text-gray-600">No relationships found.</p>
        ) : (
          <div className="space-y-1.5">
            {relationships.map((r, i) => (
              <div
                key={i}
                className="flex items-center gap-2 rounded border border-gray-700 bg-[#1e1f22] px-3 py-2 text-xs"
              >
                <span className="font-medium text-indigo-400">{r.source}</span>
                <span className="rounded-full bg-[#3f4147] px-1.5 py-0.5 text-gray-400">
                  {r.type}
                </span>
                <span className="font-medium text-indigo-400">{r.target}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex gap-2 border-t border-gray-800 pt-3">
        <button
          onClick={onEdit}
          className="flex-1 rounded-lg border border-gray-700 px-3 py-1.5 text-sm text-gray-300 hover:bg-[#404249]"
        >
          Edit
        </button>
        <button
          onClick={onApply}
          disabled={isApplying || concepts.length === 0}
          className="flex-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {isApplying ? "Saving..." : "Apply & Save"}
        </button>
      </div>
    </div>
  );
}
