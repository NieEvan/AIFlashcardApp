import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Sparkles, Loader2, ChevronRight, ChevronLeft } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import ChatWindow from "../components/chat/ChatWindow";
import CardPreview from "../components/card/CardPreview";
import CardEditor from "../components/card/CardEditor";
import ResizablePanel from "../components/layout/ResizablePanel";
import { useStreamingChat } from "../hooks/useStreamingChat";
import {
  getCurrentSession,
  generateCard,
  updateCard,
  applyCard,
  pinMessage,
  type CardResponse,
} from "../api/learning";
import apiClient from "../api/client";
import type { Topic } from "../types";

type PanelState =
  | { mode: "hidden" }
  | { mode: "loading" }
  | { mode: "card"; card: CardResponse }
  | { mode: "editor"; card: CardResponse };

export default function LearningPage() {
  const { topicId } = useParams<{ topicId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [panel, setPanel] = useState<PanelState>({ mode: "hidden" });
  const [panelOpen, setPanelOpen] = useState(false);

  const { messages, isStreaming, sendMessage, cancelStream, setMessages } =
    useStreamingChat(sessionId);

  // Fetch topic info
  const { data: topic } = useQuery({
    queryKey: ["topic", topicId],
    queryFn: async () => {
      const { data } = await apiClient.get<Topic>(`/topics/${topicId}`);
      return data;
    },
    enabled: !!topicId,
  });

  // Session initialization — one session per topic
  useEffect(() => {
    if (!topicId) return;
    let cancelled = false;

    (async () => {
      try {
        const session = await getCurrentSession(topicId);
        if (!cancelled) {
          setSessionId(session.id);
          setMessages(session.messages || []);
        }
      } catch {
        if (!cancelled) toast.error("Failed to load session");
      }
    })();

    return () => { cancelled = true; };
  }, [topicId]);

  // Pin a message
  const handlePin = async (index: number) => {
    if (!sessionId) return;
    try {
      await pinMessage(sessionId, index);
      setMessages((prev) =>
        prev.map((m, i) =>
          i === index ? { ...m, is_key_point: !m.is_key_point } : m
        )
      );
    } catch {
      toast.error("Failed to pin message");
    }
  };

  // Generate card — single AI call, goes straight to preview
  const cardMutation = useMutation({
    mutationFn: async () => {
      if (!sessionId) throw new Error("No session");
      setPanel({ mode: "loading" });
      setPanelOpen(true);

      const result = await generateCard(sessionId);
      setPanel({ mode: "card", card: result });
      return result;
    },
    onError: () => {
      toast.error("Failed to generate card");
      setPanel({ mode: "hidden" });
    },
  });

  // Edit card
  const handleEditCard = () => {
    if (panel.mode !== "card") return;
    setPanel({ mode: "editor", card: panel.card });
  };

  // Save edits
  const saveEditMutation = useMutation({
    mutationFn: async (data: CardResponse["structured_data"]) => {
      if (!sessionId) throw new Error("No session");
      const updated = await updateCard(sessionId, data);
      return updated;
    },
    onSuccess: (result) => {
      setPanel({ mode: "card", card: result });
      toast.success("Card updated");
    },
    onError: () => toast.error("Failed to save edits"),
  });

  // Apply card
  const applyMutation = useMutation({
    mutationFn: async () => {
      if (!sessionId) throw new Error("No session");
      return applyCard(sessionId);
    },
    onSuccess: (result) => {
      toast.success(
        `Saved: ${result.concepts} concepts, ${result.flashcards} flashcards, ${result.relationships} relationships`
      );
      queryClient.invalidateQueries({ queryKey: ["topics"] });
      setPanel({ mode: "hidden" });
      setPanelOpen(false);
    },
    onError: () => toast.error("Failed to apply card"),
  });

  return (
    <div className="flex h-full gap-0" style={{ background: "#1e1f22" }}>
      {/* Chat Area */}
      <div className={`flex flex-1 flex-col min-h-0 ${panelOpen ? "border-r" : ""}`} style={{ borderColor: "#3f4147" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5" style={{ borderBottom: `1px solid #3f4147` }}>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(`/topics/${topicId}`)}
              className="rounded p-1 transition-colors"
              style={{ color: "#949ba4" }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "#dbdee1"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "#949ba4"; }}
            >
              <ArrowLeft size={16} />
            </button>
            <div>
              <h2 className="text-sm font-semibold" style={{ color: "#dbdee1" }}>
                {topic?.name || "Learning"}
              </h2>
            </div>
          </div>

          <button
            onClick={() => cardMutation.mutate()}
            disabled={messages.length < 2 || cardMutation.isPending}
            className="flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-medium text-white transition-colors disabled:opacity-50"
            style={{ background: "#5865f2" }}
            onMouseEnter={(e) => { if (!cardMutation.isPending) e.currentTarget.style.background = "#4752c4"; }}
            onMouseLeave={(e) => { if (!cardMutation.isPending) e.currentTarget.style.background = "#5865f2"; }}
          >
            <Sparkles size={14} />
            Generate Learning Card
          </button>
        </div>

        {/* Chat */}
        <ChatWindow
          messages={messages}
          isStreaming={isStreaming}
          onSend={sendMessage}
          onCancel={cancelStream}
          onPin={handlePin}
        />
      </div>

      {/* Side Panel */}
      <ResizablePanel
        open={panelOpen}
        title={
          panel.mode === "loading" ? "Generating Card..." :
          panel.mode === "card" ? "Learning Card" :
          panel.mode === "editor" ? "Edit Card" :
          undefined
        }
        onClose={() => setPanelOpen(false)}
        defaultWidth={384}
        minWidth={280}
        maxWidth={700}
        className="flex flex-col"
      >
        <div className="flex flex-col overflow-y-auto p-4" style={{ background: "#2b2d31" }}>
          {/* Panel content */}
          {panel.mode === "loading" && (
            <div className="flex items-center justify-center py-20">
              <Loader2 size={32} className="animate-spin text-indigo-400" />
            </div>
          )}

          {panel.mode === "card" && (
            <>
              {panel.card.meta && panel.card.meta.is_incremental && (
                <div className="mb-3 rounded-xl border border-amber-800 bg-amber-900/20 px-3 py-2 text-xs text-amber-400">
                  Incremental extraction:{" "}
                  <strong>{panel.card.meta.new_message_count} new messages</strong>{" "}
                  processed (skipped {panel.card.meta.skipped_count} already
                  extracted). Existing concepts were included as context to avoid
                  duplicates.
                </div>
              )}
              {panel.card.meta && !panel.card.meta.is_incremental && (
                <div className="mb-3 rounded-xl border border-gray-700 bg-gray-800/50 px-3 py-2 text-xs text-gray-400">
                  Full extraction: all {panel.card.meta.new_message_count}{" "}
                  messages in conversation.
                </div>
              )}
              <CardPreview
                card={panel.card}
                onEdit={handleEditCard}
                onApply={() => applyMutation.mutate()}
                isApplying={applyMutation.isPending}
              />
            </>
          )}

          {panel.mode === "editor" && (
            <CardEditor
              card={panel.card}
              onSave={(data) => saveEditMutation.mutate(data)}
              onCancel={() => setPanel({ mode: "card", card: panel.card })}
            />
          )}
        </div>
      </ResizablePanel>

      {/* Toggle panel button (when hidden) */}
      {!panelOpen && panel.mode !== "hidden" && (
        <button
          onClick={() => setPanelOpen(true)}
          className="flex items-center gap-1 border-l border-gray-800 bg-gray-900 px-2 text-gray-500 hover:text-gray-300"
        >
          <ChevronLeft size={16} />
        </button>
      )}
    </div>
  );
}
