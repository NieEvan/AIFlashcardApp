import { useState, useRef, useEffect, useCallback } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Plus, Trash2, ChevronRight,
  Settings, Menu, Layers,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useUIStore } from "../../store/uiStore";
import { fetchTopicTree, createTopic, deleteTopic } from "../../api/topics";
import { fetchNotebooks, createNotebook, deleteNotebook } from "../../api/notebooks";
import { fetchDueItems } from "../../api/reviews";
import type { TopicTree, Notebook } from "../../types";

/* ── Color Tokens ───────────────────────────────────────────── */
const SIDEBAR_BG = "#2b2d31";
const HOVER_BG = "#404249";
const ACTIVE_BG = "#323439";
const TEXT_MUTED = "#949ba4";
const TEXT_PRIMARY = "#dbdee1";
const ACCENT = "#5865f2";
const BORDER = "#3f4147";
const DANGER = "#da373c";

export default function Sidebar() {
  const sidebarOpen = useUIStore((s) => s.sidebarOpen);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const navigate = useNavigate();

  const { data: dueData } = useQuery({
    queryKey: ["reviews-due"],
    queryFn: () => fetchDueItems(120),
    refetchInterval: 60_000,
  });
  const dueCount = dueData?.total_due ?? 0;

  // ── Resizable sidebar width ──────────────────────────────────
  const [expandedWidth, setExpandedWidth] = useState(240);
  const resizeRef = useRef<{ startX: number; startW: number } | null>(null);

  const onResizeMove = useCallback((e: PointerEvent) => {
    const r = resizeRef.current;
    if (!r) return;
    const delta = e.clientX - r.startX;
    setExpandedWidth(Math.max(180, Math.min(400, r.startW + delta)));
  }, []);

  const onResizeUp = useCallback(() => {
    resizeRef.current = null;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }, []);

  useEffect(() => {
    window.addEventListener("pointermove", onResizeMove);
    window.addEventListener("pointerup", onResizeUp);
    return () => {
      window.removeEventListener("pointermove", onResizeMove);
      window.removeEventListener("pointerup", onResizeUp);
    };
  }, [onResizeMove, onResizeUp]);

  // ── Single layout — width transition handles collapse/expand ──
  return (
    <aside
      className="flex shrink-0 flex-col overflow-hidden relative"
      style={{
        background: SIDEBAR_BG,
        width: sidebarOpen ? expandedWidth : 48,
        transition: sidebarOpen ? "none" : "width 300ms ease-in-out",
      }}
    >
      {/* Top nav: app name + collapse, Home, Review */}
      <nav className={`flex flex-col gap-1 border-b transition-all duration-300 ${
        sidebarOpen ? "p-2.5" : "p-1"
      }`} style={{ borderColor: BORDER }}>
        {/* App name + collapse button */}
        <div className={`flex items-center transition-all duration-300 relative ${
          sidebarOpen ? "justify-between px-1 py-1.5" : "justify-center py-2.5"
        }`}>
          <span
            className={`text-base font-extrabold tracking-wide whitespace-nowrap transition-all duration-300 overflow-hidden ${
              sidebarOpen ? "relative opacity-100" : "absolute opacity-0 pointer-events-none"
            }`}
            style={{ color: TEXT_PRIMARY }}
          >
            Studai
          </span>
          <button
            onClick={toggleSidebar}
            className="flex items-center justify-center rounded-lg p-1.5 transition-colors shrink-0"
            style={{ color: TEXT_MUTED }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = HOVER_BG;
              e.currentTarget.style.color = TEXT_PRIMARY;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "transparent";
              e.currentTarget.style.color = TEXT_MUTED;
            }}
            title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            <Menu size={16} />
          </button>
        </div>
        {/* Home */}
        {sidebarOpen ? (
          <SidebarLink to="/" icon={<LayoutDashboard size={16} />} exact>
            Home
          </SidebarLink>
        ) : (
          <NavLink to="/" end
            className="flex items-center justify-center rounded-lg p-1.5 transition-colors hover:bg-[#404249] active:bg-[#323439] self-center"
            style={{ color: TEXT_MUTED }}
            title="Home"
          >
            <LayoutDashboard size={16} />
          </NavLink>
        )}

        {/* Review */}
        {sidebarOpen ? (
          <NavLink
            to="/review"
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors hover:bg-[#404249] active:bg-[#323439]"
            style={{ color: TEXT_MUTED }}
          >
            <span className="shrink-0 flex items-center justify-center" style={{ width: 16, height: 16 }}>
              <Layers size={16} />
            </span>
            <span className="flex-1">Review</span>
            {dueCount > 0 && (
              <span
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                style={{ background: ACCENT }}
              >
                !
              </span>
            )}
          </NavLink>
        ) : (
          <NavLink to="/review"
            className="flex items-center justify-center rounded-lg p-1.5 transition-colors hover:bg-[#404249] active:bg-[#323439] relative self-center"
            style={{ color: TEXT_MUTED }}
            title="Review"
          >
            <Layers size={16} />
            {dueCount > 0 && (
              <span
                className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full text-[8px] font-bold text-white"
                style={{ background: ACCENT }}
              >
                !
              </span>
            )}
          </NavLink>
        )}
      </nav>

      {/* Notebooks + Topics */}
      <div
        className={`flex items-center justify-between px-3 pt-3 pb-1.5 transition-all duration-300 overflow-hidden ${
          sidebarOpen ? "opacity-100 max-h-96" : "opacity-0 max-h-0 py-0"
        }`}
        style={{ color: TEXT_MUTED }}
      >
        <span className="text-sm font-semibold whitespace-nowrap">
          Notebooks
        </span>
        <AddNotebookButton />
      </div>

      <div className={`flex-1 overflow-y-auto overflow-hidden transition-all duration-300 px-1 ${
        sidebarOpen ? "opacity-100" : "opacity-0"
      }`}>
        <NotebookList />
      </div>

      {/* Footer */}
      <NavLink
        to="/settings"
        className="flex items-center gap-2 border-t px-3 py-2.5 text-xs transition-colors"
        style={{ color: TEXT_MUTED, borderColor: BORDER }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = HOVER_BG;
          e.currentTarget.style.color = TEXT_PRIMARY;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = "transparent";
          e.currentTarget.style.color = TEXT_MUTED;
        }}
      >
        <Settings size={14} />
        <span className={`whitespace-nowrap transition-all duration-300 overflow-hidden ${
          sidebarOpen ? "relative opacity-100" : "absolute opacity-0 pointer-events-none"
        }`}>Settings</span>
      </NavLink>

      {/* Resize handle — right edge */}
      {sidebarOpen && (
        <div
          className="absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-[#5865f2]/50 transition-colors"
          style={{ zIndex: 40 }}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            resizeRef.current = { startX: e.clientX, startW: expandedWidth };
            document.body.style.cursor = "col-resize";
            document.body.style.userSelect = "none";
          }}
        />
      )}
    </aside>
  );
}

/* ── Reusable Sidebar Link ──────────────────────────────────── */

function SidebarLink({
  to, icon, children, exact,
}: {
  to: string; icon: React.ReactNode; children: React.ReactNode; exact?: boolean;
}) {
  return (
    <NavLink
      to={to}
      end={exact}
      className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors hover:bg-[#404249] active:bg-[#323439]"
      style={{ color: TEXT_MUTED }}
    >
      <span className="shrink-0 flex items-center justify-center" style={{ width: 16, height: 16 }}>
        {icon}
      </span>
      <span className="flex-1">{children}</span>
    </NavLink>
  );
}

/* ── Click-outside helper ───────────────────────────────────── */
function useClickOutside(ref: React.RefObject<HTMLElement | null>, onOutside: () => void) {
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onOutside();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [ref, onOutside]);
}

/* ── Notebook List ──────────────────────────────────────────── */

function NotebookList() {
  const { data: notebooks, isLoading } = useQuery({
    queryKey: ["notebooks"],
    queryFn: fetchNotebooks,
  });

  if (isLoading) return <p className="px-3 py-2 text-xs" style={{ color: TEXT_MUTED }}>Loading...</p>;

  return (
    <>
      {notebooks?.map((nb) => <NotebookSection key={nb.id} notebook={nb} />)}
      <UncategorizedTopics />
      {notebooks?.length === 0 && (
        <p className="px-3 py-2 text-xs" style={{ color: TEXT_MUTED }}>
          No notebooks yet — create one above.
        </p>
      )}
    </>
  );
}

/* ── Notebook Section (like a Discord category) ─────────────── */

function NotebookSection({ notebook }: { notebook: Notebook }) {
  const [expanded, setExpanded] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const confirmRef = useRef<HTMLDivElement>(null);
  const addFormRef = useRef<HTMLFormElement>(null);
  useClickOutside(confirmRef, () => setConfirming(false));
  useClickOutside(addFormRef, () => setIsAdding(false));
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState("");

  const { data: topics } = useQuery({
    queryKey: ["topics", notebook.id],
    queryFn: () => fetchTopicTree(notebook.id),
    enabled: expanded,
  });

  const addTopicMutation = useMutation({
    mutationFn: () => createTopic({ name: newName, notebook_id: notebook.id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["topics", notebook.id] });
      setNewName(""); setIsAdding(false);
      toast.success("Topic added");
    },
    onError: () => toast.error("Failed"),
  });

  const deleteNbMutation = useMutation({
    mutationFn: () => deleteNotebook(notebook.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notebooks"] });
      queryClient.invalidateQueries({ queryKey: ["topics"] });
      setConfirming(false);
      toast.success("Notebook deleted");
    },
    onError: () => {
      setConfirming(false);
      toast.error("Delete failed");
    },
  });

  return (
    <div className="mb-0.5">
      {/* Category header */}
      <div className="relative">
        <div
          className="group flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-semibold cursor-pointer select-none"
          style={{ color: TEXT_MUTED }}
          onClick={() => setExpanded(!expanded)}
          onMouseEnter={(e) => { e.currentTarget.style.color = TEXT_PRIMARY; }}
          onMouseLeave={(e) => { e.currentTarget.style.color = TEXT_MUTED; }}
        >
          <ChevronRight
            size={12}
            style={{ transform: expanded ? "rotate(90deg)" : "", transition: "transform 0.15s" }}
          />
          <span className="flex-1 truncate">{notebook.name}</span>
          {!confirming && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); setIsAdding(!isAdding); }}
                className="hidden group-hover:block rounded-lg p-0.5 hover:bg-[#404249] hover:text-white transition-colors"
                title="Add topic"
              >
                <Plus size={12} />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); setConfirming(true); }}
                className="hidden group-hover:block rounded-lg p-0.5 hover:bg-[#da373c]/20 transition-colors"
                style={{ color: DANGER }}
                title="Delete notebook"
              >
                <Trash2 size={11} />
              </button>
            </>
          )}
        </div>

        {/* Confirmation tooltip */}
        {confirming && (
          <div
            ref={confirmRef}
            className="absolute right-0 top-full z-50 mt-1 rounded-xl border p-2 shadow-lg"
            style={{ background: "#1e1f22", borderColor: "#3f4147", minWidth: 220 }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs mb-2" style={{ color: "#dbdee1" }}>
              Delete notebook <strong>{notebook.name}</strong>?
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirming(false)}
                className="rounded-lg px-2 py-1 text-xs transition-colors"
                style={{ color: "#949ba4" }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "#404249"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              >
                Cancel
              </button>
              <button
                onClick={() => deleteNbMutation.mutate()}
                disabled={deleteNbMutation.isPending}
                className="rounded-lg px-2 py-1 text-xs font-medium text-white transition-colors disabled:opacity-50"
                style={{ background: DANGER }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "#c03537"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = DANGER; }}
              >
                {deleteNbMutation.isPending ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Inline add */}
      {isAdding && (
        <form
          ref={addFormRef}
          onSubmit={(e) => { e.preventDefault(); if (newName.trim()) addTopicMutation.mutate(); }}
          className="ml-4 mt-1 mb-1.5 flex gap-1"
        >
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1 rounded-lg border px-2 py-0.5 text-xs outline-none"
            style={{ background: "#1e1f22", borderColor: BORDER, color: TEXT_PRIMARY }}
            placeholder="Topic name"
          />
          <button type="submit" className="rounded-lg px-2 py-0.5 text-xs font-medium text-white" style={{ background: ACCENT }}>
            Add
          </button>
        </form>
      )}

      {/* Topics (like Discord channels) */}
      {expanded && topics && topics.length > 0 && (
        <div className="ml-4 flex flex-col gap-0.5">
          {topics.map((topic) => (
            <TopicChannel key={topic.id} topic={topic} depth={0} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Uncategorized ──────────────────────────────────────────── */

function UncategorizedTopics() {
  const { data: topics } = useQuery({
    queryKey: ["topics", "__unfiled__"],
    queryFn: async () => {
      const all = await fetchTopicTree();
      return all.filter((t) => !t.notebook_id && !t.parent_id);
    },
  });
  if (!topics || topics.length === 0) return null;
  return (
    <div className="mb-0.5">
      <div className="px-2 py-1.5 text-sm font-semibold" style={{ color: TEXT_MUTED }}>
        Unfiled
      </div>
      <div className="ml-4">
        {topics.map((t) => <TopicChannel key={t.id} topic={t} depth={0} />)}
      </div>
    </div>
  );
}

/* ── Topic Channel (recursive, Discord channel style) ───────── */

function TopicChannel({ topic, depth }: { topic: TopicTree; depth: number }) {
  const [expanded, setExpanded] = useState(depth < 2);
  const [confirming, setConfirming] = useState(false);
  const confirmRef = useRef<HTMLDivElement>(null);
  useClickOutside(confirmRef, () => setConfirming(false));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const selectedId = useUIStore((s) => s.selectedTopicId);
  const setSelectedId = useUIStore((s) => s.setSelectedTopicId);

  const deleteMutation = useMutation({
    mutationFn: () => deleteTopic(topic.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["topics"] });
      setConfirming(false);
      toast.success("Topic deleted");
      if (location.pathname.includes(`/${topic.id}`)) {
        navigate("/", { replace: true });
      }
    },
    onError: () => {
      setConfirming(false);
      toast.error("Delete failed");
    },
  });

  const hasChildren = topic.children && topic.children.length > 0;
  const isActive = selectedId === topic.id;

  return (
    <div>
      <div className="relative">
        <div
          className="group flex items-center gap-1 rounded-lg px-2 py-1 text-sm cursor-pointer transition-colors select-none"
          style={{
            background: isActive ? ACTIVE_BG : "transparent",
            color: isActive ? TEXT_PRIMARY : TEXT_MUTED,
          }}
          onClick={() => { setSelectedId(topic.id); navigate(`/topics/${topic.id}`); }}
          onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = HOVER_BG; }}
          onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = "transparent"; }}
        >
          {hasChildren && (
            <button
              onClick={(e) => { e.stopPropagation(); setExpanded(!expanded); }}
              className="flex items-center justify-center"
              style={{ width: 16, height: 16 }}
            >
              <ChevronRight
                size={10}
                style={{ transform: expanded ? "rotate(90deg)" : "", transition: "transform 0.15s" }}
              />
            </button>
          )}
          <span className="flex-1 truncate">{topic.name}</span>
          {!confirming && (
            <button
              onClick={(e) => { e.stopPropagation(); setConfirming(true); }}
              className="hidden group-hover:block rounded-lg p-0.5 hover:bg-[#da373c]/20 transition-colors"
              style={{ color: DANGER }}
              title="Delete topic"
            >
              <Trash2 size={11} />
            </button>
          )}
        </div>

        {/* Confirmation tooltip */}
        {confirming && (
          <div
            ref={confirmRef}
            className="absolute right-0 top-full z-50 mt-1 rounded-xl border p-2 shadow-lg"
            style={{ background: "#1e1f22", borderColor: "#3f4147", minWidth: 200 }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs mb-2" style={{ color: "#dbdee1" }}>
              Delete <strong>{topic.name}</strong> and all its content?
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirming(false)}
                className="rounded-lg px-2 py-1 text-xs transition-colors"
                style={{ color: "#949ba4" }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "#404249"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              >
                Cancel
              </button>
              <button
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
                className="rounded-lg px-2 py-1 text-xs font-medium text-white transition-colors disabled:opacity-50"
                style={{ background: DANGER }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "#c03537"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = DANGER; }}
              >
                {deleteMutation.isPending ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        )}
      </div>
      {expanded && hasChildren && (
        <div className="ml-5 flex flex-col gap-0.5">
          {topic.children.map((c) => <TopicChannel key={c.id} topic={c} depth={depth + 1} />)}
        </div>
      )}
    </div>
  );
}

/* ── Add Notebook Button ────────────────────────────────────── */

function AddNotebookButton() {
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  useClickOutside(formRef, () => setIsAdding(false));

  const mutation = useMutation({
    mutationFn: () => createNotebook(name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notebooks"] });
      setName(""); setIsAdding(false);
      toast.success("Notebook created");
    },
  });

  if (isAdding) {
    return (
      <form
        ref={formRef}
        onSubmit={(e) => { e.preventDefault(); if (name.trim()) mutation.mutate(); }}
        className="flex gap-1"
      >
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-24 rounded-lg border px-1.5 py-0.5 text-xs outline-none"
          style={{ background: "#1e1f22", borderColor: BORDER, color: TEXT_PRIMARY }}
          placeholder="Name"
        />
        <button type="submit" className="rounded-lg px-1.5 py-0.5 text-xs font-medium text-white" style={{ background: ACCENT }}>
          Add
        </button>
      </form>
    );
  }

  return (
    <button
      onClick={() => setIsAdding(true)}
      className="flex items-center justify-center rounded-lg p-1 transition-colors cursor-pointer select-none"
      style={{ color: TEXT_MUTED, minWidth: 28, minHeight: 28 }}
      title="Create notebook"
      onMouseEnter={(e) => {
        e.currentTarget.style.background = HOVER_BG;
        e.currentTarget.style.color = TEXT_PRIMARY;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = "transparent";
        e.currentTarget.style.color = TEXT_MUTED;
      }}
    >
      <Plus size={16} />
    </button>
  );
}
