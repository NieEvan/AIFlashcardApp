import { useState } from "react";
import type { SegmentationResult } from "../../api/learning";

interface SegmentationPanelProps {
  segments: SegmentationResult[];
  messages: Array<{ role: string; content: string }>;
  onConfirm: (coreIndices: number[]) => void;
  onCancel: () => void;
}

export default function SegmentationPanel({
  segments,
  messages,
  onConfirm,
  onCancel,
}: SegmentationPanelProps) {
  const [overrides, setOverrides] = useState<Record<number, "core" | "tangential">>({});

  const getClassification = (idx: number): "core" | "tangential" => {
    if (idx in overrides) return overrides[idx];
    const seg = segments.find((s) => s.message_index === idx);
    return seg?.classification || "tangential";
  };

  const toggleOverride = (idx: number, current: "core" | "tangential") => {
    setOverrides((prev) => ({
      ...prev,
      [idx]: current === "core" ? "tangential" : "core",
    }));
  };

  const handleConfirm = () => {
    const coreIndices = messages
      .map((_, i) => i)
      .filter((i) => {
        const segment = segments.find((s) => s.message_index === i);
        const classification = getClassification(i);
        return classification === "core";
      });
    onConfirm(coreIndices);
  };

  return (
    <div className="space-y-3">
      <div>
        <h4 className="text-sm font-semibold text-gray-200">
          Review Segmentation
        </h4>
        <p className="mt-1 text-xs text-gray-500">
          The AI classified each message as core learning content or tangential
          discussion. Toggle any classification you disagree with, then confirm.
        </p>
      </div>

      {/* Legend */}
      <div className="flex gap-4 text-xs">
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-green-600" /> Core
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#3f4147]" /> Tangential
        </span>
      </div>

      {/* Segment list */}
      <div className="max-h-64 space-y-1.5 overflow-y-auto">
        {messages.map((msg, i) => {
          const seg = segments.find((s) => s.message_index === i);
          if (!seg) return null;
          const classification = getClassification(i);

          return (
            <button
              key={i}
              onClick={() => toggleOverride(i, classification)}
              className={`w-full rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                classification === "core"
                  ? "border-green-800 bg-green-900/20"
                  : "border-gray-700 bg-[#1e1f22]/50"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-gray-300">
                  {msg.role === "user" ? "You" : "AI"} · Message {i + 1}
                </span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                    classification === "core"
                      ? "bg-green-600/30 text-green-400"
                      : "bg-[#3f4147]/30 text-gray-500"
                  }`}
                >
                  {classification}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-gray-500">{msg.content}</p>
              <p className="mt-0.5 text-gray-600">{seg.rationale}</p>
            </button>
          );
        })}
      </div>

      {/* Actions */}
      <div className="flex gap-2 border-t border-gray-800 pt-3">
        <button
          onClick={onCancel}
          className="flex-1 rounded-xl border border-gray-700 px-3 py-1.5 text-sm text-gray-300 hover:bg-[#404249]"
        >
          Cancel
        </button>
        <button
          onClick={handleConfirm}
          className="flex-1 rounded-lg bg-[#5865f2] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#818cf8]"
        >
          Confirm & Extract
        </button>
      </div>
    </div>
  );
}
