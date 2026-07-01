import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Search, FileText, GitBranch } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import mermaid from "mermaid";
import { fetchWikiIndex, fetchWikiPage, searchWiki } from "../api/wiki";
import apiClient from "../api/client";
import type { Topic } from "../types";

// Initialize mermaid
mermaid.initialize({
  startOnLoad: false,
  theme: "dark",
  themeVariables: {
    primaryColor: "#4f46e5",
    primaryTextColor: "#e5e7eb",
    lineColor: "#6b7280",
  },
});

export default function NotebookPage() {
  const { topicId } = useParams<{ topicId: string }>();
  const navigate = useNavigate();
  const contentRef = useRef<HTMLDivElement>(null);

  const [pageContent, setPageContent] = useState<string>("");
  const [activePage, setActivePage] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    Array<{ path: string; snippet: string; line: number }>
  >([]);
  const [showSearch, setShowSearch] = useState(false);

  const { data: topic } = useQuery({
    queryKey: ["topic", topicId],
    queryFn: async () => {
      const { data } = await apiClient.get<Topic>(`/topics/${topicId}`);
      return data;
    },
    enabled: !!topicId,
  });

  // Load wiki index on mount
  const { data: indexContent } = useQuery({
    queryKey: ["wiki-index"],
    queryFn: fetchWikiIndex,
  });

  // Try to load the topic overview page
  useEffect(() => {
    if (!topic || !topicId) return;
    const topicSlug = topic.name.toLowerCase().replace(/\s+/g, "-");
    const overviewPath = `topics/${topicSlug}/_overview.md`;

    fetchWikiPage(overviewPath)
      .then((content) => {
        setPageContent(content);
        setActivePage(overviewPath);
      })
      .catch(() => {
        // Fallback: show index
        if (indexContent) {
          setPageContent(indexContent);
          setActivePage("index.md");
        }
      });
  }, [topic, topicId, indexContent]);

  // Re-render mermaid diagrams when content changes
  useEffect(() => {
    if (!contentRef.current) return;
    // Find and render mermaid code blocks
    const mermaidBlocks = contentRef.current.querySelectorAll(
      "pre code.language-mermaid"
    );
    mermaidBlocks.forEach(async (block, i) => {
      const code = block.textContent || "";
      try {
        const { svg } = await mermaid.render(`mermaid-${Date.now()}-${i}`, code);
        const container = block.parentElement;
        if (container) {
          container.innerHTML = svg;
        }
      } catch {
        // Invalid mermaid syntax — leave as code block
      }
    });
  }, [pageContent]);

  // Handle wiki page link clicks within content
  const handleContentClick = async (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.tagName === "A" && target.getAttribute("href")?.endsWith(".md")) {
      e.preventDefault();
      const href = target.getAttribute("href")!;
      try {
        const content = await fetchWikiPage(href);
        setPageContent(content);
        setActivePage(href);
      } catch {
        // Page not found, ignore
      }
    }
  };

  // Search
  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    const results = await searchWiki(searchQuery);
    setSearchResults(results);
    setShowSearch(true);
  };

  return (
    <div className="flex h-full flex-col min-h-0">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-800 px-4 py-3">
        <button
          onClick={() => navigate(`/topics/${topicId}`)}
          className="rounded p-1 text-gray-500 hover:text-gray-300"
        >
          <ArrowLeft size={16} />
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowSearch(!showSearch)}
            className="flex items-center gap-1 rounded-lg border border-gray-700 px-3 py-1.5 text-xs text-gray-300 hover:bg-gray-800"
          >
            <Search size={14} /> Search Wiki
          </button>
          <button
            onClick={() => navigate(`/graph/${topicId}`)}
            className="flex items-center gap-1 rounded-lg border border-gray-700 px-3 py-1.5 text-xs text-gray-300 hover:bg-gray-800"
          >
            <GitBranch size={14} /> Graph View
          </button>
        </div>
      </div>

      {/* Search bar */}
      {showSearch && (
        <div className="border-b border-gray-800 bg-gray-900 px-4 py-3">
          <div className="flex gap-2">
            <input
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder="Search all wiki pages..."
              className="flex-1 rounded-lg border border-gray-700 bg-gray-800 px-3 py-1.5 text-sm text-gray-200 focus:border-indigo-500 focus:outline-none"
            />
            <button
              onClick={() => setShowSearch(false)}
              className="rounded-lg border border-gray-700 px-3 py-1.5 text-xs text-gray-400 hover:bg-gray-800"
            >
              Close
            </button>
          </div>
          {searchResults.length > 0 && (
            <div className="mt-2 space-y-1">
              {searchResults.map((r, i) => (
                <button
                  key={i}
                  onClick={async () => {
                    const content = await fetchWikiPage(r.path);
                    setPageContent(content);
                    setActivePage(r.path);
                    setShowSearch(false);
                  }}
                  className="block w-full rounded px-3 py-2 text-left text-xs hover:bg-gray-800"
                >
                  <span className="font-medium text-indigo-400">{r.path}</span>
                  <span className="ml-2 text-gray-500">line {r.line}:</span>
                  <span className="ml-1 text-gray-400">{r.snippet}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {!pageContent ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <FileText size={40} className="mx-auto text-gray-600" />
              <p className="mt-4 text-lg font-medium text-gray-300">
                No notebook content yet
              </p>
              <p className="mt-2 text-sm text-gray-500">
                Complete a learning session and apply a card to generate wiki pages.
              </p>
            </div>
          </div>
        ) : (
          <div
            ref={contentRef}
            onClick={handleContentClick}
            className="prose prose-invert mx-auto max-w-3xl p-8 [&_h1]:text-4xl [&_h1]:font-extrabold"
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
    </div>
  );
}
