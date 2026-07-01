import { useNavigate } from "react-router-dom";
import { ArrowLeft, AlertTriangle, AlertCircle, Info, Loader2, Sparkles } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../api/client";

const CARD_BG = "#2b2d31";
const BORDER = "#3f4147";
const ACCENT = "#5865f2";
const TEXT_MUTED = "#949ba4";
const DANGER = "#da373c";
const AMBER = "#f0b232";
const GREEN = "#23a55a";

interface LintFinding {
  severity: "high" | "medium" | "low";
  category: string;
  title: string;
  description: string;
  affected_pages: string[];
  suggested_fix: string;
}

interface LintResult {
  findings: LintFinding[];
  summary: string;
  pages_analyzed: number;
}

const SEVERITY_ICON: Record<string, React.ReactNode> = {
  high: <AlertTriangle size={14} style={{ color: DANGER }} />,
  medium: <AlertCircle size={14} style={{ color: AMBER }} />,
  low: <Info size={14} style={{ color: GREEN }} />,
};

export default function LintPage() {
  const navigate = useNavigate();

  const lintMutation = useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<LintResult>("/lint/run");
      return data;
    },
    onError: () => toast.error("Lint failed"),
  });

  const result = lintMutation.data;

  return (
    <div className="mx-auto max-w-2xl px-6 py-8 h-full overflow-y-auto">
      <button
        onClick={() => navigate("/settings")}
        className="mb-4 flex items-center gap-1 text-xs transition-colors"
        style={{ color: TEXT_MUTED }}
        onMouseEnter={(e) => { e.currentTarget.style.color = "#dbdee1"; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = TEXT_MUTED; }}
      >
        <ArrowLeft size={12} /> Settings
      </button>

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold" style={{ color: "#dbdee1" }}>Wiki Lint</h2>
          <p className="mt-1 text-sm" style={{ color: TEXT_MUTED }}>
            AI health-check for your knowledge base
          </p>
        </div>
        <button
          onClick={() => lintMutation.mutate()}
          disabled={lintMutation.isPending}
          className="flex items-center gap-2 rounded px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-50"
          style={{ background: ACCENT }}
          onMouseEnter={(e) => { if (!lintMutation.isPending) e.currentTarget.style.background = "#4752c4"; }}
          onMouseLeave={(e) => { if (!lintMutation.isPending) e.currentTarget.style.background = ACCENT; }}
        >
          {lintMutation.isPending ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Sparkles size={14} />
          )}
          Run Lint
        </button>
      </div>

      {/* Results */}
      {result && (
        <div className="mt-6 space-y-4">
          {/* Summary */}
          <div className="rounded border p-4" style={{ background: CARD_BG, borderColor: BORDER }}>
            <p className="text-sm" style={{ color: "#dbdee1" }}>{result.summary}</p>
            <p className="mt-1 text-xs" style={{ color: TEXT_MUTED }}>
              Analyzed {result.pages_analyzed} pages · {result.findings.length} finding(s)
            </p>
          </div>

          {/* Findings */}
          {result.findings.length === 0 ? (
            <div className="rounded border p-8 text-center" style={{ borderColor: BORDER }}>
              <p className="text-sm font-medium" style={{ color: GREEN }}>All clear!</p>
              <p className="mt-1 text-xs" style={{ color: TEXT_MUTED }}>No issues found in your wiki.</p>
            </div>
          ) : (
            result.findings.map((f, i) => (
              <div
                key={i}
                className="rounded border p-4"
                style={{
                  background: CARD_BG,
                  borderColor: f.severity === "high" ? DANGER : f.severity === "medium" ? AMBER : BORDER,
                }}
              >
                <div className="flex items-start gap-3">
                  {SEVERITY_ICON[f.severity]}
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold" style={{ color: "#dbdee1" }}>{f.title}</h4>
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-medium uppercase"
                        style={{
                          background: f.severity === "high" ? "rgba(218,55,60,0.15)" : f.severity === "medium" ? "rgba(240,178,50,0.15)" : "rgba(35,165,90,0.15)",
                          color: f.severity === "high" ? DANGER : f.severity === "medium" ? AMBER : GREEN,
                        }}
                      >
                        {f.severity}
                      </span>
                      <span className="text-[10px] uppercase" style={{ color: TEXT_MUTED }}>
                        {f.category}
                      </span>
                    </div>
                    <p className="mt-1 text-sm" style={{ color: "#dbdee1" }}>{f.description}</p>
                    {f.affected_pages.length > 0 && (
                      <p className="mt-1 text-xs" style={{ color: TEXT_MUTED }}>
                        Pages: {f.affected_pages.join(", ")}
                      </p>
                    )}
                    <p className="mt-2 text-xs" style={{ color: "#dbdee1" }}>
                      <span className="font-medium">Fix:</span> {f.suggested_fix}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Empty state */}
      {!result && !lintMutation.isPending && (
        <div className="mt-12 text-center">
          <p className="text-sm" style={{ color: TEXT_MUTED }}>
            Click "Run Lint" to scan your wiki for contradictions, stale claims,
            orphan pages, missing cross-references, and overdue reviews.
          </p>
        </div>
      )}
    </div>
  );
}
