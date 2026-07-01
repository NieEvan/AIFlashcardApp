import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MessageSquare, Layers, GitGraph, BookOpen, ChevronLeft, ChevronRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { fetchTopicTree } from "../api/topics";
import { fetchDueItems, fetchReviewCalendar, type CalendarDay } from "../api/reviews";

const CARD_BG = "#2b2d31";
const BORDER = "#3f4147";
const ACCENT = "#5865f2";
const TEXT_MUTED = "#949ba4";

function getIntensity(count: number, max: number): string {
  if (count === 0) return "#1e1f22";
  // Use sqrt scale so lower counts stay visible even when max is large.
  // When max is 0 (no items in range), treat any count > 0 as full intensity.
  const ratio = max > 0 ? Math.sqrt(count / max) : 1;
  return getIntensityByRatio(ratio);
}

function getIntensityByRatio(ratio: number): string {
  if (ratio === 0) return "#1e1f22";
  if (ratio <= 0.25) return "rgba(88,101,242,0.2)";
  if (ratio <= 0.5) return "rgba(88,101,242,0.4)";
  if (ratio <= 0.75) return "rgba(88,101,242,0.65)";
  return "rgba(88,101,242,0.9)";
}

export default function DashboardPage() {
  const navigate = useNavigate();

  const { data: topics } = useQuery({
    queryKey: ["topics"],
    queryFn: () => fetchTopicTree(),
  });

  const { data: due } = useQuery({
    queryKey: ["reviews-due"],
    queryFn: () => fetchDueItems(120),
  });

  const { data: calendar } = useQuery({
    queryKey: ["reviews-calendar"],
    queryFn: () => fetchReviewCalendar(84), // 12 weeks
  });

  return (
    <div className="mx-auto max-w-3xl px-6 py-8 h-full overflow-y-auto">
      <h2 className="text-xl font-bold" style={{ color: "#dbdee1" }}>Home</h2>

      {/* Quick actions */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <ActionCard
          icon={<MessageSquare size={18} />}
          title="Learn"
          desc="Chat with AI"
          onClick={() => {
            if (topics && topics.length > 0) navigate(`/topics/${topics[0].id}`);
          }}
        />
        <ActionCard
          icon={<Layers size={18} />}
          title="Review"
          desc={`${due?.total_due ?? 0} items due`}
          highlight={!!due?.total_due}
          onClick={() => navigate("/review")}
        />
        <ActionCard
          icon={<GitGraph size={18} />}
          title="Graph"
          desc="Concept relationships"
          onClick={() => {
            if (topics && topics.length > 0) navigate(`/graph/${topics[0].id}`);
          }}
        />
        <ActionCard
          icon={<BookOpen size={18} />}
          title="Notebook"
          desc="Browse your wiki"
          onClick={() => {
            if (topics && topics.length > 0) navigate(`/notebook/${topics[0].id}`);
          }}
        />
      </div>

      {/* Calendar + Topics side by side */}
      <div className="mt-6 grid grid-cols-2 gap-4">
        {/* Review Calendar */}
        {calendar && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: TEXT_MUTED }}>
                Reviews
              </h3>
              <span className="text-xs" style={{ color: TEXT_MUTED }}>
                {calendar.overdue > 0 && `${calendar.overdue} overdue`}
              </span>
            </div>
            <div
              className="rounded-xl border p-3"
              style={{ background: CARD_BG, borderColor: BORDER }}
            >
              <SimpleCalendar calendar={calendar.calendar} maxCount={calendar.max_count} />
            </div>
          </div>
        )}

        {/* Topics */}
        {topics && topics.length > 0 && (
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider" style={{ color: TEXT_MUTED }}>
              Topics
            </h3>
            <div className="rounded-xl border" style={{ borderColor: BORDER, background: CARD_BG }}>
              {topics.slice(0, 6).map((t) => (
                <button
                  key={t.id}
                  onClick={() => navigate(`/topics/${t.id}`)}
                  className="flex w-full items-center gap-3 border-b px-4 py-2.5 text-left text-sm transition-colors last:border-b-0"
                  style={{ borderColor: BORDER, color: "#dbdee1" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "#35373c"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  <span>{t.icon}</span>
                  <span className="flex-1 font-medium truncate">{t.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Month Calendar ─────────────────────────────────────────── */

function SimpleCalendar({ calendar, maxCount }: { calendar: CalendarDay[]; maxCount: number }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [tooltip, setTooltip] = useState<{ text: string; x: number; y: number } | null>(null);

  const today = new Date();
  const targetDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const targetYear = targetDate.getFullYear();
  const targetMonth = targetDate.getMonth(); // 0-based

  const monthName = targetDate.toLocaleString("default", { month: "long", year: "numeric" });

  // Build a lookup from date string -> count
  const lookup: Record<string, number> = {};
  for (const d of calendar) lookup[d.date] = d.count;

  // Days in target month
  const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();

  // What day of week is the 1st? (0=Sun, we want Mon=0)
  const firstDow = new Date(targetYear, targetMonth, 1).getDay();
  const startOffset = firstDow === 0 ? 6 : firstDow - 1;

  // Build flat grid of exactly 42 cells (6 rows x 7 cols)
  const cells: { label: string; date: string; count: number; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    if (i < startOffset) {
      cells.push({ label: "", date: "", count: 0, inMonth: false });
    } else {
      const dayNum = i - startOffset + 1;
      if (dayNum <= daysInMonth) {
        const dateStr = `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
        cells.push({
          label: String(dayNum),
          date: dateStr,
          count: lookup[dateStr] || 0,
          inMonth: true,
        });
      } else {
        cells.push({ label: "", date: "", count: 0, inMonth: false });
      }
    }
  }

  const dayHeaders = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  return (
    <div>
      {/* Month header + nav */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold" style={{ color: "#dbdee1" }}>
          {monthName}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setMonthOffset((o) => o - 1)}
            className="w-6 h-6 rounded flex items-center justify-center hover:bg-[#35373c] transition-colors"
            style={{ color: TEXT_MUTED }}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            onClick={() => setMonthOffset(0)}
            className="text-[10px] px-1.5 rounded hover:bg-[#35373c] transition-colors leading-none flex items-center"
            style={{ color: TEXT_MUTED }}
          >
            Month
          </button>
          <button
            onClick={() => setMonthOffset((o) => o + 1)}
            className="w-6 h-6 rounded flex items-center justify-center hover:bg-[#35373c] transition-colors"
            style={{ color: TEXT_MUTED }}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1">
        {/* Day headers */}
        {dayHeaders.map((d) => (
          <div
            key={d}
            className="text-center text-[10px] pb-1"
            style={{ color: TEXT_MUTED }}
          >
            {d}
          </div>
        ))}

        {/* Day cells */}
        {cells.map((cell, i) => {
          const tipText =
            cell.inMonth && cell.count > 0
              ? `${cell.count} item${cell.count !== 1 ? "s" : ""} due`
              : "";

          return (
            <div
              key={i}
              className="rounded-md flex items-center justify-center text-[11px] cursor-default relative"
              style={{
                height: 30,
                background: cell.inMonth ? getIntensity(cell.count, maxCount) : "transparent",
                color: cell.inMonth
                  ? cell.count > 0 ? "#fff" : TEXT_MUTED
                  : "transparent",
              }}
              onMouseEnter={(e) => {
                if (!tipText) return;
                const rect = e.currentTarget.getBoundingClientRect();
                setTooltip({ text: tipText, x: rect.left + rect.width / 2, y: rect.top });
              }}
              onMouseMove={(e) => {
                if (!tipText) return;
                setTooltip({ text: tipText, x: e.clientX, y: e.clientY });
              }}
              onMouseLeave={() => setTooltip(null)}
            >
              {cell.label}
            </div>
          );
        })}
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="fixed z-50 pointer-events-none px-2 py-1 rounded text-[11px] whitespace-nowrap"
          style={{
            left: tooltip.x + 8,
            top: tooltip.y - 28,
            background: "#1e1f22",
            border: "1px solid #3f4147",
            color: "#dbdee1",
            boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
          }}
        >
          {tooltip.text}
        </div>
      )}

      {/* Legend */}
      <div className="mt-3 flex items-center gap-1.5 text-[10px]" style={{ color: TEXT_MUTED }}>
        Less
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
          <span
            key={ratio}
            className="inline-block rounded-md"
            style={{
              width: 12, height: 12,
              background: getIntensityByRatio(ratio),
            }}
          />
        ))}
        More
      </div>
    </div>
  );
}

/* ── Action Card ────────────────────────────────────────────── */

function ActionCard({
  icon, title, desc, onClick, highlight,
}: {
  icon: React.ReactNode; title: string; desc: string; onClick: () => void; highlight?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors"
      style={{
        background: highlight ? "rgba(88,101,242,0.08)" : CARD_BG,
        borderColor: highlight ? "rgba(88,101,242,0.25)" : BORDER,
      }}
      onMouseEnter={(e) => { e.currentTarget.style.background = highlight ? "rgba(88,101,242,0.15)" : "#35373c"; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = highlight ? "rgba(88,101,242,0.08)" : CARD_BG; }}
    >
      <div className="rounded-lg p-1.5" style={{ background: "rgba(88,101,242,0.15)", color: ACCENT }}>
        {icon}
      </div>
      <div>
        <p className="text-sm font-medium" style={{ color: "#dbdee1" }}>{title}</p>
        <p className="text-xs" style={{ color: TEXT_MUTED }}>{desc}</p>
      </div>
    </button>
  );
}
