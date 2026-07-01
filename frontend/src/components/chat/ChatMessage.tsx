import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import { Pin, Copy, Eye, Check } from "lucide-react";
import type { Message } from "../../types";

interface ChatMessageProps {
  message: Message;
  index: number;
  onPin?: (index: number) => void;
}

export default function ChatMessage({ message, index, onPin }: ChatMessageProps) {
  const isUser = message.role === "user";
  const isEmpty = !message.content && !isUser;
  const [showRaw, setShowRaw] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyRaw = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`group flex gap-3 py-2.5 ${isUser ? "flex-row-reverse" : ""}`}>
      <div className={`min-w-0 max-w-[75%] ${isUser ? "" : "flex-1"}`}>
        {isUser ? (
          <div
            className="rounded-lg px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap"
            style={{ background: "#383a40", color: "#dbdee1" }}
          >
            {message.content}
          </div>
        ) : (
          <div className="text-sm leading-relaxed" style={{ color: "#dbdee1" }}>
            {isEmpty ? (
              <span className="inline-block w-1.5 h-4 animate-pulse rounded-sm" style={{ background: "#5865f2" }} />
            ) : showRaw ? (
              <pre className="text-xs leading-relaxed whitespace-pre-wrap font-mono p-3 rounded border" style={{ background: "#111", color: "#aaa", borderColor: "#3f4147", maxHeight: 400, overflow: "auto" }}>
                {message.content}
              </pre>
            ) : (
              <div className="prose prose-invert max-w-none">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm, remarkMath]}
                  rehypePlugins={[rehypeKatex, rehypeHighlight]}
                >
                  {message.content}
                </ReactMarkdown>
              </div>
            )}
          </div>
        )}

        {/* Action buttons — visible on hover for AI messages */}
        {!isUser && message.content && (
          <div className="mt-1 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
            {onPin && (
              <button
                onClick={() => onPin(index)}
                className={`flex items-center gap-1 rounded px-1 py-0.5 text-xs ${
                  message.is_key_point ? "text-amber-400" : "text-gray-500 hover:text-gray-300"
                }`}
              >
                <Pin size={10} />
                {message.is_key_point ? "Key point" : "Pin"}
              </button>
            )}
            <button
              onClick={() => setShowRaw(!showRaw)}
              className="flex items-center gap-1 rounded px-1 py-0.5 text-xs text-gray-500 hover:text-gray-300"
            >
              <Eye size={10} />
              {showRaw ? "Rendered" : "Raw"}
            </button>
            <button
              onClick={copyRaw}
              className="flex items-center gap-1 rounded px-1 py-0.5 text-xs text-gray-500 hover:text-gray-300"
            >
              {copied ? <Check size={10} className="text-green-400" /> : <Copy size={10} />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
