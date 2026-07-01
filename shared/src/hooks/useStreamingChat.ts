import { useState, useRef, useCallback } from "react";
import {
  streamChatMessage,
  webStreamAdapter,
  type StreamAdapter,
  type SessionResponse,
} from "../api/learning";

type Messages = SessionResponse["messages"];
type SetMessagesFn = (
  messages: Messages | ((prev: Messages) => Messages)
) => void;

export interface UseStreamingChatOptions {
  /** Platform-specific stream adapter. Defaults to web (ReadableStream). */
  adapter?: StreamAdapter;
}

export interface UseStreamingChatReturn {
  messages: Messages;
  isStreaming: boolean;
  sendMessage: (content: string) => void;
  cancelStream: () => void;
  setMessages: SetMessagesFn;
}

export function useStreamingChat(
  sessionId: string | null,
  options?: UseStreamingChatOptions
): UseStreamingChatReturn {
  const adapter = options?.adapter ?? webStreamAdapter;
  const [messages, setMessages] = useState<Messages>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<{ abort: () => void } | null>(null);

  const sendMessage = useCallback(
    (content: string) => {
      if (!sessionId || isStreaming) return;

      const userMsg = {
        role: "user" as const,
        content,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsStreaming(true);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant" as const,
          content: "",
          timestamp: new Date().toISOString(),
        },
      ]);

      const handle = streamChatMessage(
        sessionId,
        content,
        adapter,
        // onToken
        (token) => {
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            if (last && last.role === "assistant") {
              updated[updated.length - 1] = {
                ...last,
                content: last.content + token,
              };
            }
            return updated;
          });
        },
        // onDone
        (_messageIndex) => {
          setIsStreaming(false);
        },
        // onError
        (error) => {
          setIsStreaming(false);
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            if (last && last.role === "assistant" && last.content === "") {
              updated[updated.length - 1] = {
                ...last,
                content: `⚠️ Error: ${error}`,
              };
            }
            return updated;
          });
        }
      );

      abortRef.current = handle;
    },
    [sessionId, isStreaming, adapter]
  );

  const cancelStream = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
  }, []);

  return { messages, isStreaming, sendMessage, cancelStream, setMessages };
}
