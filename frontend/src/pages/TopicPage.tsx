import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, GitGraph, Layers, MessageSquare, Upload } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import mermaid from "mermaid";
import apiClient from "../api/client";
import { fetchWikiPage } from "../api/wiki";
import type { Topic } from "../types";

const CARD_BG = "#313338";
const BORDER = "#3f4147";
const ACCENT = "#5865f2";
const TEXT_MUTED = "#949ba4";

mermaid.initialize({
  startOnLoad: false,
  theme: "dark",
  themeVariables: {
    primaryColor: "#4f46e5",
    primaryTextColor: "#e5e7eb",
    lineColor: "#6b7280",
  },
});

export default function TopicPage() {
  const { topicId } = useParams<{ topicId: string }>();
  const navigate = useNavigate();
  const contentRef = useRef<HTMLDivElement>(null);

  const { data: topic, isLoading } = useQuery({
    queryKey: ["topic", topicId],
    queryFn: async () => {
      const { data } = await apiClient.get<Topic>(`/topics/${topicId}`);
      return data;
    },
    enabled: !!topicId,
  });

  // ── Wiki content ──────────────────────────────────────────────
  const [pageContent, setPageContent] = useState<string>("");

  useEffect(() => {
    if (!topic || !topicId) return;
    const topicSlug = topic.name.toLowerCase().replace(/\s+/g, "-");
    const overviewPath = `topics/${topicSlug}/_overview.md`;

    fetchWikiPage(overviewPath)
      .then((content) => {
        // Strip the leading # Title + blank line since we already show the topic name
        const idx = content.indexOf("\n\n");
        const stripped = idx !== -1 ? content.slice(idx + 2) : content;
        setPageContent(stripped);
      })
      .catch(() => setPageContent(""));
  }, [topic, topicId]);

  // Re-render mermaid diagrams when content changes
  useEffect(() => {
    if (!contentRef.current) return;
    const blocks = contentRef.current.querySelectorAll("pre code.language-mermaid");
    blocks.forEach(async (block, i) => {
      const code = block.textContent || "";
      try {
        const { svg } = await mermaid.render(`mermaid-topic-${Date.now()}-${i}`, code);
        const container = block.parentElement;
        if (container) container.innerHTML = svg;
      } catch { /* invalid syntax */ }
    });
  }, [pageContent]);

  // Handle wiki page link clicks
  const handleContentClick = async (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.tagName === "A" && target.getAttribute("href")?.endsWith(".md")) {
      e.preventDefault();
      const href = target.getAttribute("href")!;
      try {
        const content = await fetchWikiPage(href);
        setPageContent(content);
      } catch { /* page not found */ }
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-t-transparent" style={{ borderColor: `${ACCENT}`, borderTopColor: "transparent" }} />
      </div>
    );
  }

  if (!topic) {
    return <div className="py-20 text-center" style={{ color: TEXT_MUTED }}>Topic not found.</div>;
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-8 h-full overflow-y-auto">
      {/* Breadcrumb */}
      <button
        onClick={() => navigate("/")}
        className="mb-4 flex items-center gap-1 text-xs transition-colors"
        style={{ color: TEXT_MUTED }}
        onMouseEnter={(e) => { e.currentTarget.style.color = "#dbdee1"; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = TEXT_MUTED; }}
      >
        <ArrowLeft size={12} /> Home
      </button>

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold" style={{ color: "#dbdee1" }}>
          {topic.name}
        </h1>
        {topic.description && (
          <p className="mt-1 text-sm" style={{ color: TEXT_MUTED }}>{topic.description}</p>
        )}
      </div>

      {/* Actions */}
      <div className="mb-8 grid grid-cols-2 gap-3">
        <QuickBtn icon={<MessageSquare size={16} />} label="Learn" onClick={() => navigate(`/learn/${topic.id}`)} />
        <QuickBtn icon={<Layers size={16} />} label="Review" onClick={() => navigate(`/review?topic=${topic.id}`)} />
        <QuickBtn icon={<GitGraph size={16} />} label="Graph" onClick={() => navigate(`/graph/${topic.id}`)} />
        <QuickBtn icon={<Upload size={16} />} label="Ingest" onClick={() => navigate(`/topics/${topic.id}/ingest`)} />
      </div>

      {/* Notebook content */}
      {pageContent && (
        <div
          ref={contentRef}
          onClick={handleContentClick}
          className="prose prose-invert max-w-none [&_h1]:text-3xl [&_h1]:font-extrabold"
        >
          <ReactMarkdown
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[rehypeKatex, rehypeHighlight]}
          >
            {pageContent}
          </ReactMarkdown>
        </div>
      )}
    </div>
  );
}

/* ── Quick Action Button ────────────────────────────────────── */

function QuickBtn({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors"
      style={{ background: CARD_BG, borderColor: BORDER, color: "#dbdee1" }}
      onMouseEnter={(e) => { e.currentTarget.style.background = "#35373c"; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = CARD_BG; }}
    >
      <span style={{ color: ACCENT }}>{icon}</span>
      {label}
    </button>
  );
}
