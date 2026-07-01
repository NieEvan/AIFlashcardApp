import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { CardResponse } from "../../api/learning";

interface CardEditorProps {
  card: CardResponse;
  onSave: (data: CardResponse["structured_data"]) => void;
  onCancel: () => void;
}

export default function CardEditor({ card, onSave, onCancel }: CardEditorProps) {
  const [data, setData] = useState(card.structured_data);

  const updateConcept = (index: number, field: "name" | "definition", value: string) => {
    const concepts = [...data.concepts];
    concepts[index] = { ...concepts[index], [field]: value };
    setData({ ...data, concepts });
  };

  const addConcept = () => {
    setData({
      ...data,
      concepts: [...data.concepts, { name: "", definition: "" }],
    });
  };

  const removeConcept = (index: number) => {
    const concepts = data.concepts.filter((_, i) => i !== index);
    setData({ ...data, concepts });
  };

  const updateRelationship = (
    index: number,
    field: "source" | "target" | "type" | "description",
    value: string
  ) => {
    const relationships = [...data.relationships];
    relationships[index] = { ...relationships[index], [field]: value };
    setData({ ...data, relationships });
  };

  const addRelationship = () => {
    setData({
      ...data,
      relationships: [
        ...data.relationships,
        { source: "", target: "", type: "related_to", description: "" },
      ],
    });
  };

  const removeRelationship = (index: number) => {
    const relationships = data.relationships.filter((_, i) => i !== index);
    setData({ ...data, relationships });
  };

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500">
          Summary
        </label>
        <textarea
          value={data.summary}
          onChange={(e) => setData({ ...data, summary: e.target.value })}
          rows={3}
          className="w-full rounded-lg border border-gray-700 bg-[#1e1f22] px-3 py-2 text-sm text-gray-200 focus:border-[#5865f2] focus:outline-none"
        />
      </div>

      {/* Concepts */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Concepts
          </label>
          <button
            onClick={addConcept}
            className="flex items-center gap-1 rounded text-xs text-[#818cf8] hover:text-indigo-300"
          >
            <Plus size={12} /> Add
          </button>
        </div>
        <div className="space-y-2">
          {data.concepts.map((c, i) => (
            <div
              key={i}
              className="rounded-xl border border-gray-700 bg-[#1e1f22] p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <input
                  value={c.name}
                  onChange={(e) => updateConcept(i, "name", e.target.value)}
                  placeholder="Concept name"
                  className="flex-1 rounded border border-gray-700 bg-[#1e1f22] px-2 py-1 text-sm font-medium text-gray-200 focus:border-[#5865f2] focus:outline-none"
                />
                <button
                  onClick={() => removeConcept(i)}
                  className="rounded p-1 text-gray-600 hover:text-red-400"
                >
                  <Trash2 size={12} />
                </button>
              </div>
              <textarea
                value={c.definition}
                onChange={(e) => updateConcept(i, "definition", e.target.value)}
                placeholder="Definition"
                rows={2}
                className="mt-2 w-full rounded border border-gray-700 bg-[#1e1f22] px-2 py-1 text-xs text-gray-300 focus:border-[#5865f2] focus:outline-none"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Relationships */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Relationships
          </label>
          <button
            onClick={addRelationship}
            className="flex items-center gap-1 rounded text-xs text-[#818cf8] hover:text-indigo-300"
          >
            <Plus size={12} /> Add
          </button>
        </div>
        <div className="space-y-2">
          {data.relationships.map((r, i) => (
            <div
              key={i}
              className="rounded-xl border border-gray-700 bg-[#1e1f22] p-3"
            >
              <div className="flex items-center gap-2">
                <input
                  value={r.source}
                  onChange={(e) =>
                    updateRelationship(i, "source", e.target.value)
                  }
                  placeholder="Source"
                  className="w-28 rounded border border-gray-700 bg-[#1e1f22] px-2 py-1 text-xs text-[#818cf8] focus:border-[#5865f2] focus:outline-none"
                />
                <select
                  value={r.type}
                  onChange={(e) =>
                    updateRelationship(i, "type", e.target.value)
                  }
                  className="rounded border border-gray-700 bg-[#1e1f22] px-2 py-1 text-xs text-gray-300 focus:border-[#5865f2] focus:outline-none"
                >
                  <option value="prerequisite_of">prerequisite_of</option>
                  <option value="builds_on">builds_on</option>
                  <option value="contrasts_with">contrasts_with</option>
                  <option value="example_of">example_of</option>
                  <option value="related_to">related_to</option>
                </select>
                <input
                  value={r.target}
                  onChange={(e) =>
                    updateRelationship(i, "target", e.target.value)
                  }
                  placeholder="Target"
                  className="w-28 rounded border border-gray-700 bg-[#1e1f22] px-2 py-1 text-xs text-[#818cf8] focus:border-[#5865f2] focus:outline-none"
                />
                <button
                  onClick={() => removeRelationship(i)}
                  className="ml-auto rounded p-1 text-gray-600 hover:text-red-400"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2 border-t border-gray-800 pt-3">
        <button
          onClick={onCancel}
          className="flex-1 rounded-lg border border-gray-700 px-3 py-1.5 text-sm text-gray-300 hover:bg-[#1e1f22]"
        >
          Cancel
        </button>
        <button
          onClick={() => onSave(data)}
          className="flex-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500"
        >
          Save Changes
        </button>
      </div>
    </div>
  );
}
