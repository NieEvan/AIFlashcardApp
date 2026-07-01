import { api } from "./client";
import type { Message } from "../types";

export interface SessionResponse {
  id: string;
  topic_id: string;
  title: string;
  messages: Message[];
  status: string;
  created_at: string;
  updated_at: string;
}

export interface SessionListItem {
  id: string;
  topic_id: string;
  title: string;
  message_count: number;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface SegmentationResult {
  message_index: number;
  classification: "core" | "tangential";
  rationale: string;
}

export interface CardResponse {
  card_id: string;
  structured_data: {
    concepts: Array<{ name: string; definition: string }>;
    relationships: Array<{
      source: string;
      target: string;
      type: string;
      description: string;
    }>;
    summary: string;
  };
  is_edited: boolean;
  is_applied: boolean;
  meta?: {
    start_index: number;
    end_index: number;
    is_incremental: boolean;
    skipped_count: number;
    new_message_count: number;
  };
}

export interface ApplyCardResult {
  card_id: string;
  concepts: number;
  flashcards: number;
  relationships: number;
  review_items: number;
}

export async function createSession(
  topicId: string,
  title?: string
): Promise<SessionResponse> {
  return api.post<SessionResponse>(`/topics/${topicId}/sessions`, {
    title: title || "New Learning Session",
  });
}

export async function getCurrentSession(
  topicId: string
): Promise<SessionResponse> {
  return api.get<SessionResponse>(`/topics/${topicId}/sessions/current`);
}

export async function getSession(sessionId: string): Promise<SessionResponse> {
  return api.get<SessionResponse>(`/sessions/${sessionId}`);
}

export async function listSessions(
  topicId: string
): Promise<SessionListItem[]> {
  return api.get<SessionListItem[]>(`/topics/${topicId}/sessions`);
}

export async function deleteSession(sessionId: string): Promise<void> {
  await api.delete(`/sessions/${sessionId}`);
}

export async function pinMessage(
  sessionId: string,
  messageIndex: number
): Promise<void> {
  await api.patch(`/sessions/${sessionId}/messages/${messageIndex}/pin`);
}

export async function generateCard(sessionId: string): Promise<CardResponse> {
  return api.post<CardResponse>(`/sessions/${sessionId}/generate-card`);
}

export async function getCard(sessionId: string): Promise<CardResponse> {
  return api.get<CardResponse>(`/sessions/${sessionId}/card`);
}

export async function updateCard(
  sessionId: string,
  structuredData: CardResponse["structured_data"]
): Promise<CardResponse> {
  return api.put<CardResponse>(`/sessions/${sessionId}/card`, {
    structured_data: structuredData,
  });
}

export async function applyCard(
  sessionId: string,
  structuredData?: CardResponse["structured_data"]
): Promise<ApplyCardResult> {
  return api.post<ApplyCardResult>(
    `/sessions/${sessionId}/apply-card`,
    structuredData ? { structured_data: structuredData } : undefined
  );
}

// ── SSE Streaming ─────────────────────────────────────────────

/**
 * Stream adapter interface.
 *
 * The web platform uses `ReadableStream`; React Native does not support it
 * yet and needs an alternative (e.g. `react-native-sse` or a polyfill).  Each
 * platform injects its own adapter.
 */
export interface StreamAdapter {
  /**
   * Open a streaming POST connection.
   * @returns A cancel function.
   */
  stream: (
    path: string,
    body: unknown,
    callbacks: {
      onToken: (token: string) => void;
      onDone: (messageIndex: number) => void;
      onError: (error: string) => void;
    },
    signal?: AbortSignal
  ) => { abort: () => void };
}

/**
 * Default web-stream adapter using the native Fetch + ReadableStream API.
 */
export const webStreamAdapter: StreamAdapter = {
  stream(path, body, callbacks, signal) {
    const controller = new AbortController();
    const combinedSignal = signal ?? controller.signal;

    api
      .stream(path, body, combinedSignal)
      .then(async (response) => {
        if (!response.ok) {
          const text = await response.text();
          callbacks.onError(text);
          return;
        }
        const reader = response.body?.getReader();
        if (!reader) return;

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const event = JSON.parse(line.slice(6));
                if (event.type === "token") {
                  callbacks.onToken(event.data);
                } else if (event.type === "done") {
                  callbacks.onDone(event.data.message_index);
                } else if (event.type === "error") {
                  callbacks.onError(event.data);
                }
              } catch {
                // skip unparseable lines
              }
            }
          }
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        callbacks.onError(err instanceof Error ? err.message : String(err));
      });

    return { abort: () => controller.abort() };
  },
};

// ── High-level streaming function ──────────────────────────────

/**
 * Stream a chat message via SSE.
 *
 * @param sessionId  The learning session ID.
 * @param content    The user's message content.
 * @param adapter    Platform-specific stream adapter.
 * @param onToken    Called with each token as it arrives.
 * @param onDone     Called with the message index when streaming completes.
 * @param onError    Called if an error occurs.
 * @returns A cancel function.
 */
export function streamChatMessage(
  sessionId: string,
  content: string,
  adapter: StreamAdapter,
  onToken: (token: string) => void,
  onDone: (messageIndex: number) => void,
  onError: (error: string) => void
): { abort: () => void } {
  return adapter.stream(
    `/sessions/${sessionId}/messages`,
    { content },
    { onToken, onDone, onError }
  );
}
