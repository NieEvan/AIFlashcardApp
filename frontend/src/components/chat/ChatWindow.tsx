import { useEffect, useRef } from "react";
import ChatMessage from "./ChatMessage";
import ChatInput from "./ChatInput";
import type { Message } from "../../types";

interface ChatWindowProps {
  messages: Message[];
  isStreaming: boolean;
  onSend: (content: string) => void;
  onCancel: () => void;
  onPin: (index: number) => void;
  disabled?: boolean;
}

export default function ChatWindow({
  messages,
  isStreaming,
  onSend,
  onCancel,
  onPin,
  disabled,
}: ChatWindowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const userScrolledUp = useRef(false);

  // Track if user has manually scrolled up
  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    userScrolledUp.current = !atBottom;
  };

  // Auto-scroll to bottom only when new content arrives and user hasn't scrolled up
  useEffect(() => {
    if (!userScrolledUp.current || messages.length <= 1) {
      bottomRef.current?.scrollIntoView({ behavior: "instant" as any });
    }
  }, [messages]);

  // Reset scroll state when messages reset (new session)
  useEffect(() => {
    if (messages.length === 0) {
      userScrolledUp.current = false;
    }
  }, [messages.length === 0]);

  return (
    <div className="flex h-full flex-col min-h-0">
      {/* Messages */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-8 py-4"
      >
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <div className="text-center" style={{ color: "#949ba4" }}>
              <p className="text-base font-medium">Start a conversation</p>
              <p className="mt-1 text-sm">
                Ask Deepseek about this topic and build your knowledge.
              </p>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl">
            {messages.map((msg, i) => (
              <ChatMessage
                key={`${i}-${msg.role}`}
                message={msg}
                index={i}
                onPin={onPin}
              />
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <ChatInput
        onSend={onSend}
        onCancel={onCancel}
        isStreaming={isStreaming}
        disabled={disabled}
      />
    </div>
  );
}
