import { useState, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, CheckCircle, XCircle, TrendingUp,
  ChevronRight, Loader2, Brain, Pencil, X,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import toast from "react-hot-toast";
import {
  fetchDueItems, startReviewSession, submitAnswer, completeSession,
  type ReviewItemData, type AnswerResult,
  type SessionStats,
} from "../api/reviews";
import { deleteFlashcard, updateFlashcard as updateFlashcardApi } from "../api/flashcards";

/* ── Types ─────────────────────────────────────────────────────── */

type Screen = "setup" | "active" | "results";

interface ResultEntry {
  item: ReviewItemData;
  givenAnswer: string;
  result: AnswerResult | null;
  isCorrect: boolean;
  rating: number;
}

/* ── Main Page ─────────────────────────────────────────────────── */

export default function ReviewPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [screen, setScreen] = useState<Screen>("setup");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [items, setItems] = useState<ReviewItemData[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [results, setResults] = useState<ResultEntry[]>([]);
  const [sessionStats, setSessionStats] = useState<SessionStats | null>(null);

  const { data: dueData, isLoading: dueLoading } = useQuery({
    queryKey: ["reviews-due"],
    queryFn: () => fetchDueItems(120),
  });

  const startMutation = useMutation({
    mutationFn: async () => {
      if (!dueData?.groups) throw new Error("No data");
      const allIds = dueData.groups.flatMap((g) => g.items.map((i) => i.id));
      return startReviewSession(allIds);
    },
    onSuccess: (data) => {
      setSessionId(data.session_id);
      setItems(data.items);
      setCurrentIndex(0);
      setResults([]);
      setScreen("active");
    },
    onError: () => toast.error("Failed to start review"),
  });

  const handleStart = () => {
    if ((dueData?.total_due ?? 0) === 0) {
      toast("No items due for review!");
      return;
    }
    startMutation.mutate();
  };

  const handleAnswer = useCallback(
    async (givenAnswer: string, isCorrect: boolean, rating: number) => {
      if (!sessionId) return;
      const item = items[currentIndex];

      let result: AnswerResult | null = null;

      try {
        result = await submitAnswer(
          sessionId, item.id, givenAnswer, isCorrect, rating === 4 ? 0.9 : rating === 3 ? 0.7 : 0.3
        );
      } catch {
        result = null;
      }

      const entry: ResultEntry = {
        item,
        givenAnswer,
        result,
        isCorrect,
        rating,
      };
      setResults((prev) => [...prev, entry]);

      // Re-append "Again" items to the end of the session queue
      if (rating === 1) {
        setItems((prev) => [...prev, item]);
      }

      const hasMore = (currentIndex + 1 < items.length) || rating === 1;
      if (hasMore) {
        setCurrentIndex((i) => i + 1);
      } else {
        try {
          const stats = await completeSession(sessionId);
          setSessionStats(stats);
        } catch {
          const localCorrect = [...results, entry].filter((r) => r.isCorrect).length;
          setSessionStats({
            session_id: sessionId,
            total: items.length,
            correct: localCorrect,
            accuracy: Math.round((localCorrect / items.length) * 100 * 10) / 10,
            average_rating: 0,
            completed_at: new Date().toISOString(),
          });
        }
        queryClient.invalidateQueries({ queryKey: ["reviews-due"] });
        queryClient.invalidateQueries({ queryKey: ["reviews-calendar"] });
        setScreen("results");
      }
    },
    [sessionId, items, currentIndex, queryClient]
  );

  return (
    <div className="mx-auto max-w-2xl py-8 h-full overflow-y-auto">
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <button
          onClick={() => navigate("/")}
          className="rounded p-1 text-gray-500 hover:text-gray-300"
        >
          <ArrowLeft size={16} />
        </button>
        <h2 className="text-xl font-bold text-gray-100">Review</h2>
      </div>

      {screen === "setup" && (
        <SetupScreen
          dueLoading={dueLoading}
          dueData={dueData}
          isStarting={startMutation.isPending}
          onStart={handleStart}
        />
      )}
      {screen === "active" && items[currentIndex] && (
        <ActiveReviewScreen
          item={items[currentIndex]}
          currentIndex={currentIndex}
          total={items.length}
          onAnswer={handleAnswer}
        />
      )}
      {screen === "results" && sessionStats && (
        <ResultsScreen
          stats={sessionStats}
          results={results}
          onDone={() => {
            queryClient.invalidateQueries({ queryKey: ["reviews-due"] });
            queryClient.invalidateQueries({ queryKey: ["reviews-calendar"] });
            navigate("/");
          }}
        />
      )}
    </div>
  );
}

/* ── Setup Screen ──────────────────────────────────────────────── */

function SetupScreen({
  dueLoading, dueData, isStarting, onStart,
}: {
  dueLoading: boolean;
  dueData?: { total_due: number; groups: Array<any> };
  isStarting: boolean;
  onStart: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-gray-800 bg-[#2b2d31] p-6 text-center">
        <Brain size={40} className="mx-auto text-indigo-400" />
        <h3 className="mt-4 text-lg font-semibold text-gray-200">
          Spaced Repetition Review
        </h3>
        <p className="mt-2 text-sm text-gray-400">
          {dueLoading
            ? "Checking for due reviews..."
            : dueData?.total_due === 0
            ? "Nothing due right now! You're all caught up."
            : `${dueData?.total_due} item(s) due across ${dueData?.groups?.length ?? 0} topic(s).`}
        </p>
        <button
          onClick={onStart}
          disabled={isStarting || dueLoading || (dueData?.total_due ?? 0) === 0}
          className="mt-4 flex items-center gap-2 mx-auto rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {isStarting ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Brain size={16} />
          )}
          Start Review
        </button>
      </div>

      {/* Due items by topic */}
      {dueData?.groups && dueData.groups.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-gray-400">Due by Topic</h3>
          {dueData.groups.map((g: any) => (
            <div
              key={g.topic_id}
              className="rounded-xl border border-gray-800 bg-[#2b2d31] p-4"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium text-gray-200">
                  {g.topic_name}
                </h4>
                <span className="rounded-full bg-indigo-600/20 px-2 py-0.5 text-xs text-indigo-400">
                  {g.total} due
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Active Review Screen ──────────────────────────────────────── */

function ActiveReviewScreen({
  item, currentIndex, total, onAnswer,
}: {
  item: ReviewItemData;
  currentIndex: number;
  total: number;
  onAnswer: (givenAnswer: string, isCorrect: boolean, rating: number) => void;
}) {
  const [showAnswer, setShowAnswer] = useState(false);
  const [mcqSelected, setMcqSelected] = useState<string | null>(null);
  const [mcqSubmitted, setMcqSubmitted] = useState(false);

  const fc = item.flashcard;
  const cardType = fc?.card_type ?? "basic";
  const isBasic = cardType === "basic" || cardType === "definition" || cardType === "free_text";
  const isMCQ = cardType === "mcq";

  // For basic/definition: user flips, then self-rates
  const handleBasicRating = (rating: number) => {
    onAnswer(fc?.back || "", rating >= 3, rating);
    setShowAnswer(false);
  };

  // For MCQ: user selects, sees result, then auto-advances
  const handleMCQSubmit = () => {
    if (!mcqSelected || !fc) return;
    const correctLabel = fc.correct_answer;
    const isCorrect = mcqSelected === correctLabel;
    setMcqSubmitted(true);
  };

  const handleMCQNext = (rating?: number) => {
    if (!fc) return;
    const isCorrect = mcqSelected === fc.correct_answer;
    const r = rating ?? (isCorrect ? 4 : 1);
    onAnswer(mcqSelected || "", isCorrect, r);
    setMcqSelected(null);
    setMcqSubmitted(false);
  };

  // ── Keyboard shortcuts ───────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Don't intercept when typing in textarea
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;

      // Basic / Definition: any key reveals answer
      if (isBasic) {
        if (!showAnswer) { setShowAnswer(true); return; }
        if (e.key === "h") { handleBasicRating(1); return; }
        if (e.key === "j") { handleBasicRating(2); return; }
        if (e.key === "k") { handleBasicRating(3); return; }
        if (e.key === "l") { handleBasicRating(4); return; }
      }

      // MCQ: after submission, h/j/k/l rate
      if (isMCQ && mcqSubmitted) {
        if (e.key === "h") { handleMCQNext(1); return; }
        if (e.key === "j") { handleMCQNext(2); return; }
        if (e.key === "k") { handleMCQNext(3); return; }
        if (e.key === "l") { handleMCQNext(4); return; }
      }

    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isBasic, isMCQ, showAnswer, mcqSubmitted]);

  return (
    <div className="space-y-6">
      {/* Progress */}
      <div className="flex items-center justify-between text-sm text-gray-500">
        <span>
          Question {currentIndex + 1} of {total}
        </span>
        <div className="flex items-center gap-3">
          {fc && (
            <>
              <EditFlashcardInline
                flashcard={fc}
                onSaved={() => toast.success("Flashcard updated")}
              />
              <button
                onClick={async () => {
                  if (!confirm("Delete this flashcard?")) return;
                  try {
                    await deleteFlashcard(fc.id);
                    toast.success("Deleted");
                    onAnswer("deleted", false, 1);
                  } catch { toast.error("Delete failed"); }
                }}
                className="text-xs text-red-400 hover:text-red-300 hover:bg-red-400/10 rounded px-1.5 py-0.5 transition-colors"
              >
                Delete
              </button>
            </>
          )}
        </div>
      </div>
      <div className="h-1.5 rounded-full bg-gray-800">
        <div
          className="h-full rounded-full bg-[#5865f2] transition-all"
          style={{ width: `${((currentIndex + 1) / total) * 100}%` }}
        />
      </div>

      {/* Basic / Definition card */}
      {isBasic && (
        <div className="space-y-4">
          <div
            onClick={() => setShowAnswer(!showAnswer)}
            className="cursor-pointer rounded-xl border border-gray-700 bg-[#2b2d31] p-8 text-center min-h-48 flex items-center justify-center hover:border-gray-500 hover:bg-[#323539] active:bg-[#282a2e] transition-colors select-none"
          >
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                {showAnswer ? "Answer" : "Question"}
              </p>
              <div className="text-lg leading-relaxed text-gray-200 prose prose-invert max-w-none [&_p]:my-1">
                <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                  {showAnswer ? fc?.back : fc?.front}
                </ReactMarkdown>
              </div>
            </div>
          </div>

          {showAnswer && (
            <div className="grid grid-cols-4 gap-3">
              {[
                { rating: 1, label: "Againk", color: "bg-red-600/65 hover:bg-red-600/85" },
                { rating: 2, label: "Hard", color: "bg-orange-600/65 hover:bg-orange-600/85" },
                { rating: 3, label: "Good", color: "bg-green-600/65 hover:bg-green-600/85" },
                { rating: 4, label: "Easy", color: "bg-emerald-600/65 hover:bg-emerald-600/85" },
              ].map(({ rating, label, color }) => (
                <button
                  key={rating}
                  onClick={() => handleBasicRating(rating)}
                  className={`rounded-lg py-2.5 text-sm font-medium text-white transition-colors w-full ${color}`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {!showAnswer && (
            <p className="text-center text-xs text-gray-600">
              Click the card to reveal the answer, then self-rate
            </p>
          )}
        </div>
      )}

      {/* MCQ */}
      {isMCQ && fc?.options && (
        <div className="space-y-3">
          <div className="rounded-xl border border-gray-700 bg-[#2b2d31] p-6">
            <div className="text-base leading-relaxed text-gray-200 prose prose-invert max-w-none [&_p]:my-1">
              <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                {fc.front}
              </ReactMarkdown>
            </div>
          </div>
          <div className="space-y-2">
            {fc.options.map((opt) => {
              let borderColor = "border-gray-700";
              let bgColor = "bg-[#2b2d31]";
              if (mcqSubmitted) {
                if (opt.is_correct) {
                  borderColor = "border-green-500";
                  bgColor = "bg-green-600/20";
                } else if (opt.label === mcqSelected) {
                  borderColor = "border-red-500";
                  bgColor = "bg-red-600/20";
                }
              } else if (mcqSelected === opt.label) {
                borderColor = "border-[#5865f2]";
                bgColor = "bg-[#404249]/20";
              }

              return (
                <button
                  key={opt.label}
                  onClick={() => { if (!mcqSubmitted) setMcqSelected(opt.label); }}
                  disabled={mcqSubmitted}
                  className={`w-full rounded-lg border px-4 py-3 text-left text-sm transition-colors ${borderColor} ${bgColor} ${
                    mcqSubmitted ? "cursor-default" : "hover:border-gray-600"
                  }`}
                  style={{ color: mcqSubmitted && opt.is_correct ? "#bbf7d0" : mcqSubmitted && opt.label === mcqSelected ? "#fecaca" : "#d1d5db" }}
                >
                  <span className="font-medium">{opt.label}.</span>{" "}
                  <span className="prose prose-invert max-w-none [&_p]:my-1 [&_p]:inline">
                    <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                      {opt.text}
                    </ReactMarkdown>
                  </span>
                </button>
              );
            })}
          </div>
          {!mcqSubmitted ? (
            <button
              onClick={handleMCQSubmit}
              disabled={!mcqSelected}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              Submit Answer
              <ChevronRight size={14} />
            </button>
          ) : (
            <div className="space-y-3">
              {fc.explanation && (
                <div className="rounded-xl border border-gray-700 bg-[#2b2d31]/80 p-4 text-sm text-gray-300">
                  <span className="font-medium text-gray-400">Explanation: </span>
                  <span className="prose prose-invert max-w-none [&_p]:my-1">
                    <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                      {fc.explanation}
                    </ReactMarkdown>
                  </span>
                </div>
              )}
              <div className="grid grid-cols-4 gap-3">
                {[
                  { rating: 1, label: "Again", color: "bg-red-600/65 hover:bg-red-600/85" },
                  { rating: 2, label: "Hard", color: "bg-orange-600/65 hover:bg-orange-600/85" },
                  { rating: 3, label: "Good", color: "bg-green-600/65 hover:bg-green-600/85" },
                  { rating: 4, label: "Easy", color: "bg-emerald-600/65 hover:bg-emerald-600/85" },
                ].map(({ rating, label, color }) => (
                  <button
                    key={rating}
                    onClick={() => handleMCQNext()}
                    className={`rounded-lg py-2.5 text-sm font-medium text-white transition-colors w-full ${color}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
}

/* ── Results Screen ────────────────────────────────────────────── */

function ResultsScreen({
  stats, results, onDone,
}: {
  stats: SessionStats;
  results: ResultEntry[];
  onDone: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-gray-800 bg-[#2b2d31] p-6 text-center">
        <p className="text-2xl font-bold text-gray-100">{stats.accuracy}%</p>
        <p className="text-sm text-gray-500">{stats.correct}/{stats.total} correct</p>
        <p className="text-xs text-gray-600 mt-1">Avg rating: {stats.average_rating}</p>
      </div>

      {/* Per-item breakdown */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-gray-400">Item Breakdown</h3>
        {results.map((r, i) => (
          <div
            key={i}
            className="flex items-start gap-3 rounded-xl border border-gray-800 bg-[#2b2d31] p-3"
          >
            {r.isCorrect ? (
              <CheckCircle size={16} className="mt-0.5 text-green-400 shrink-0" />
            ) : (
              <XCircle size={16} className="mt-0.5 text-red-400 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm text-gray-300 truncate">
                {r.item.flashcard?.front || "Unknown item"}
              </p>
              <div className="mt-1 flex gap-3 text-xs text-gray-500 items-center">
                <span className="flex items-center gap-1">
                  <TrendingUp size={10} />
                  Rating: {r.rating}/4
                </span>
                {r.item.flashcard && (
                  <button
                    onClick={async () => {
                      if (!confirm("Delete this flashcard?")) return;
                      try {
                        await deleteFlashcard(r.item.flashcard!.id);
                        toast.success("Deleted");
                      } catch { toast.error("Delete failed"); }
                    }}
                    className="ml-auto text-red-400 hover:text-red-300 hover:bg-red-400/10 rounded px-1.5 py-0.5 transition-colors"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={onDone}
        className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-500"
      >
        Back to Dashboard
      </button>
    </div>
  );
}

/* ── Inline Flashcard Editor ─────────────────────────────────── */

function EditFlashcardInline({
  flashcard, onSaved,
}: {
  flashcard: { id: string; front: string; back: string };
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [front, setFront] = useState(flashcard.front);
  const [back, setBack] = useState(flashcard.back);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateFlashcardApi(flashcard.id, front, back);
      onSaved();
      setEditing(false);
    } catch {
      toast.error("Save failed");
    }
    setSaving(false);
  };

  if (!editing) {
    return (
      <button
        onClick={() => setEditing(true)}
        className="text-xs text-gray-500 hover:text-gray-300 hover:bg-gray-400/10 rounded px-1.5 py-0.5 transition-colors flex items-center gap-1"
      >
        <Pencil size={10} /> Edit
      </button>
    );
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/30"
        onClick={() => setEditing(false)}
      />
      {/* Modal */}
      <div
        className="absolute z-50 left-1/2 -translate-x-1/2 top-12 w-[48rem] max-w-[calc(100%-2rem)] rounded-xl border p-5 shadow-2xl"
        style={{ background: "#2b2d31", borderColor: "#3f4147" }}
      >
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-semibold" style={{ color: "#dbdee1" }}>Edit Flashcard</span>
          <button
            onClick={() => setEditing(false)}
            className="rounded-lg p-1 transition-colors hover:bg-[#404249]"
            style={{ color: "#949ba4" }}
          >
            <X size={14} />
          </button>
        </div>
        <label className="block mb-1.5 text-xs font-medium" style={{ color: "#949ba4" }}>Question</label>
        <textarea
          value={front}
          onChange={(e) => setFront(e.target.value)}
          rows={2}
          className="w-full rounded-lg border px-3 py-2 text-sm mb-4 resize-none outline-none focus:border-[#5865f2] transition-colors"
          style={{ background: "#1e1f22", borderColor: "#3f4147", color: "#dbdee1" }}
        />
        <label className="block mb-1.5 text-xs font-medium" style={{ color: "#949ba4" }}>Answer</label>
        <textarea
          value={back}
          onChange={(e) => setBack(e.target.value)}
          rows={3}
          className="w-full rounded-lg border px-3 py-2 text-sm mb-4 resize-none outline-none focus:border-[#5865f2] transition-colors"
          style={{ background: "#1e1f22", borderColor: "#3f4147", color: "#dbdee1" }}
        />
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => setEditing(false)}
            className="rounded-lg px-3 py-1.5 text-xs flex items-center gap-1.5 transition-colors hover:bg-[#404249]"
            style={{ color: "#949ba4" }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-white flex items-center gap-1.5 transition-all duration-150 disabled:opacity-50 bg-[#5865f2] hover:bg-[#818cf8] active:scale-[0.98]"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </>
  );
}
