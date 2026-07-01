import { useCallback, useRef, useState } from "react";

interface ResizablePanelProps {
  open: boolean;
  onClose?: () => void;
  title?: string;
  minWidth?: number;
  maxWidth?: number;
  defaultWidth?: number;
  /** Extra class names appended to the outer container. */
  className?: string;
  children: React.ReactNode;
}

export default function ResizablePanel({
  open,
  onClose,
  title,
  minWidth = 240,
  maxWidth = 600,
  defaultWidth = 320,
  className = "",
  children,
}: ResizablePanelProps) {
  const [width, setWidth] = useState(defaultWidth);
  const dragging = useRef(false);
  const startX = useRef(0);
  const startW = useRef(0);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      dragging.current = true;
      startX.current = e.clientX;
      startW.current = width;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    },
    [width],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragging.current) return;
      const dx = startX.current - e.clientX;
      setWidth(Math.min(maxWidth, Math.max(minWidth, startW.current + dx)));
    },
    [minWidth, maxWidth],
  );

  const onPointerUp = useCallback((e: React.PointerEvent) => {
    dragging.current = false;
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
  }, []);

  if (!open) return null;

  return (
    <div
      className={`overflow-y-auto border-l shadow-2xl ${className}`}
      style={{
        width,
        background: "#2b2d31",
        borderColor: "#3f4147",
        position: "relative",
      }}
    >
      {/* Drag handle — left edge */}
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        className="absolute left-0 top-0 z-30 h-full w-1.5 cursor-col-resize hover:bg-[#5865f2]/50 transition-colors"
        style={{ touchAction: "none" }}
      />

      {/* Header */}
      {(title || onClose) && (
        <div className="flex items-center justify-between border-b border-gray-700 p-4">
          {title && (
            <h3 className="text-sm font-semibold text-gray-200">{title}</h3>
          )}
          {onClose && (
            <button
              onClick={onClose}
              className="ml-auto rounded p-1 text-gray-500 hover:text-gray-300"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          )}
        </div>
      )}

      {/* Content */}
      {children}
    </div>
  );
}
