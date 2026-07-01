import { useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Upload, FileText, Loader2, Sparkles,
  CheckCircle, Clock, Trash2, ExternalLink,
} from "lucide-react";
import toast from "react-hot-toast";
import { uploadSource, processSource, listSources, deleteSource, type ProcessResult } from "../api/ingest";

const CARD_BG = "#2b2d31";
const BORDER = "#3f4147";
const ACCENT = "#5865f2";
const TEXT_MUTED = "#949ba4";

export default function IngestPage() {
  const { topicId } = useParams<{ topicId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [result, setResult] = useState<ProcessResult | null>(null);

  const { data: sources, isLoading } = useQuery({
    queryKey: ["ingest-sources", topicId],
    queryFn: () => listSources(topicId),
    enabled: !!topicId,
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      return uploadSource(file, topicId);
    },
    onSuccess: (doc) => {
      queryClient.invalidateQueries({ queryKey: ["ingest-sources"] });
      toast.success(`Uploaded: ${doc.filename}`);
      // Auto-process
      setProcessingId(doc.id);
      processSource(doc.id)
        .then((r) => { setResult(r); setProcessingId(null); toast.success(`Processed: ${r.concepts_extracted} concepts`); })
        .catch(() => { setProcessingId(null); toast.error("Processing failed"); })
        .finally(() => queryClient.invalidateQueries({ queryKey: ["ingest-sources"] }));
    },
    onError: () => toast.error("Upload failed"),
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadMutation.mutate(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const deleteMutation = useMutation({
    mutationFn: deleteSource,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ingest-sources"] });
      toast.success("Source deleted");
    },
  });

  return (
    <div className="mx-auto max-w-3xl px-6 py-8 h-full overflow-y-auto">
      {/* Header */}
      <button
        onClick={() => navigate(`/topics/${topicId}`)}
        className="mb-4 flex items-center gap-1 text-xs transition-colors"
        style={{ color: TEXT_MUTED }}
        onMouseEnter={(e) => { e.currentTarget.style.color = "#dbdee1"; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = TEXT_MUTED; }}
      >
        <ArrowLeft size={12} /> Home
      </button>

      <h2 className="text-xl font-bold" style={{ color: "#dbdee1" }}>Ingest</h2>
      <p className="mt-1 text-sm" style={{ color: TEXT_MUTED }}>
        Drop papers, articles, or notes. The AI reads them, extracts concepts, and updates your wiki.
      </p>

      {/* Upload area */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.txt,.md,.py,.json,.csv"
        onChange={handleFileChange}
        className="hidden"
      />
      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={uploadMutation.isPending}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded border-2 border-dashed px-6 py-10 text-sm transition-colors disabled:opacity-50"
        style={{ borderColor: BORDER, color: TEXT_MUTED }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = ACCENT;
          e.currentTarget.style.color = ACCENT;
          e.currentTarget.style.background = "rgba(88,101,242,0.05)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = BORDER;
          e.currentTarget.style.color = TEXT_MUTED;
          e.currentTarget.style.background = "transparent";
        }}
      >
        {uploadMutation.isPending ? (
          <Loader2 size={18} className="animate-spin" />
        ) : (
          <Upload size={18} />
        )}
        {uploadMutation.isPending
          ? "Uploading..."
          : "Click to upload a file (.pdf, .txt, .md)"}
      </button>

      {/* Processing indicator */}
      {processingId && (
        <div
          className="mt-4 flex items-center gap-3 rounded border px-4 py-3"
          style={{ background: CARD_BG, borderColor: BORDER }}
        >
          <Loader2 size={16} className="animate-spin" style={{ color: ACCENT }} />
          <div>
            <p className="text-sm font-medium" style={{ color: "#dbdee1" }}>
              AI is reading and extracting...
            </p>
            <p className="text-xs" style={{ color: TEXT_MUTED }}>
              Cross-referencing with your existing wiki
            </p>
          </div>
        </div>
      )}

      {/* Result */}
      {result && (
        <div
          className="mt-4 rounded border p-4 space-y-3"
          style={{ background: CARD_BG, borderColor: BORDER }}
        >
          <div className="flex items-center gap-2">
            <CheckCircle size={16} style={{ color: "#23a55a" }} />
            <span className="text-sm font-semibold" style={{ color: "#dbdee1" }}>
              Processing complete
            </span>
          </div>

          {/* Stats */}
          <div className="flex gap-4 text-sm">
            <span style={{ color: "#dbdee1" }}>
              <strong>{result.concepts_extracted}</strong> concepts
            </span>
            <span style={{ color: "#dbdee1" }}>
              <strong>{result.relationships_found}</strong> relationships
            </span>
            <span style={{ color: "#dbdee1" }}>
              <strong>{result.counts.flashcards}</strong> flashcards
            </span>
          </div>

          {/* Summary */}
          {result.summary && (
            <p className="text-sm" style={{ color: TEXT_MUTED }}>{result.summary}</p>
          )}

          {/* Wiki updates */}
          {result.wiki_updates?.new_pages?.length > 0 && (
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: "#dbdee1" }}>New wiki pages:</p>
              {result.wiki_updates.new_pages.map((p, i) => (
                <p key={i} className="text-xs" style={{ color: TEXT_MUTED }}>• {p}</p>
              ))}
            </div>
          )}
          {result.wiki_updates?.contradictions?.length > 0 && (
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: "#f0b232" }}>
                ⚠ Potential contradictions:
              </p>
              {result.wiki_updates.contradictions.map((c, i) => (
                <p key={i} className="text-xs" style={{ color: TEXT_MUTED }}>• {c}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Source list */}
      <div className="mt-8">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider" style={{ color: TEXT_MUTED }}>
          Sources ({sources?.length || 0})
        </h3>
        {isLoading ? (
          <p className="text-sm" style={{ color: TEXT_MUTED }}>Loading...</p>
        ) : sources && sources.length > 0 ? (
          <div className="rounded border" style={{ borderColor: BORDER, background: CARD_BG }}>
            {sources.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between border-b px-4 py-2.5 text-sm last:border-b-0"
                style={{ borderColor: BORDER }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileText size={14} style={{ color: TEXT_MUTED }} />
                  <span className="truncate" style={{ color: "#dbdee1" }}>{s.filename}</span>
                  {s.status === "processed" && (
                    <CheckCircle size={12} style={{ color: "#23a55a" }} />
                  )}
                  {s.status === "pending" && (
                    <Clock size={12} style={{ color: "#f0b232" }} />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs" style={{ color: TEXT_MUTED }}>
                    {s.status}
                  </span>
                  {s.status === "processed" && s.contributed_page_paths?.length > 0 && (
                    <span className="text-xs" style={{ color: TEXT_MUTED }}>
                      {s.contributed_page_paths.length} pages
                    </span>
                  )}
                  <button
                    onClick={() => {
                      if (confirm(`Delete "${s.filename}"?`)) deleteMutation.mutate(s.id);
                    }}
                    className="rounded p-0.5 transition-colors"
                    style={{ color: TEXT_MUTED }}
                    onMouseEnter={(e) => { e.currentTarget.style.color = "#da373c"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.color = TEXT_MUTED; }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm" style={{ color: TEXT_MUTED }}>
            No sources yet. Upload one above.
          </p>
        )}
      </div>
    </div>
  );
}
