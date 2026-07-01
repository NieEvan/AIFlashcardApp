import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Shuffle,
  RotateCw,
  Plus,
} from "lucide-react";
import toast from "react-hot-toast";
import { fetchFlashcards, createFlashcard, deleteFlashcard } from "../api/flashcards";
import apiClient from "../api/client";
import type { Topic, Flashcard } from "../types";

export default function FlashcardPage() {
  const { topicId } = useParams<{ topicId: string }>();
  const navigate = useNavigate();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newFront, setNewFront] = useState("");
  const [newBack, setNewBack] = useState("");

  const { data: topic } = useQuery({
    queryKey: ["topic", topicId],
    queryFn: async () => {
      const { data } = await apiClient.get<Topic>(`/topics/${topicId}`);
      return data;
    },
    enabled: !!topicId,
  });

  const { data: flashcards, isLoading, refetch } = useQuery({
    queryKey: ["flashcards", topicId],
    queryFn: () => fetchFlashcards(topicId!),
    enabled: !!topicId,
  });

  const cards = flashcards || [];
  const current = cards[currentIndex];

  const goNext = () => {
    setIsFlipped(false);
    setCurrentIndex((i) => (i + 1) % cards.length);
  };

  const goPrev = () => {
    setIsFlipped(false);
    setCurrentIndex((i) => (i - 1 + cards.length) % cards.length);
  };

  const shuffle = () => {
    setIsFlipped(false);
    setCurrentIndex(Math.floor(Math.random() * cards.length));
  };

  const handleAdd = async () => {
    if (!newFront.trim() || !newBack.trim() || !topicId) return;
    try {
      await createFlashcard(topicId, newFront, newBack);
      toast.success("Flashcard added");
      setNewFront("");
      setNewBack("");
      setShowAddForm(false);
      refetch();
    } catch {
      toast.error("Failed to add flashcard");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      setIsFlipped(!isFlipped);
    } else if (e.key === "ArrowRight") {
      goNext();
    } else if (e.key === "ArrowLeft") {
      goPrev();
    }
  };

  return (
    <div className="flex h-full flex-col min-h-0" onKeyDown={handleKeyDown} tabIndex={0}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-800 px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(`/topics/${topicId}`)}
            className="rounded p-1 text-gray-500 hover:text-gray-300"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <h2 className="text-sm font-semibold text-gray-200">
              {topic?.name || "Flashcards"}
            </h2>
            <p className="text-xs text-gray-500">
              {cards.length} cards · Use Space to flip, arrows to navigate
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center gap-1 rounded-lg border border-gray-700 px-3 py-1.5 text-xs text-gray-300 hover:bg-gray-800"
        >
          <Plus size={14} /> Add Card
        </button>
      </div>

      {/* Add form */}
      {showAddForm && (
        <div className="border-b border-gray-800 bg-gray-900 px-4 py-3">
          <div className="flex gap-3">
            <input
              autoFocus
              value={newFront}
              onChange={(e) => setNewFront(e.target.value)}
              placeholder="Front (question)"
              className="flex-1 rounded-xl border border-gray-700 bg-gray-800 px-3 py-1.5 text-sm text-gray-200 focus:border-indigo-500 focus:outline-none"
            />
            <input
              value={newBack}
              onChange={(e) => setNewBack(e.target.value)}
              placeholder="Back (answer)"
              className="flex-1 rounded-xl border border-gray-700 bg-gray-800 px-3 py-1.5 text-sm text-gray-200 focus:border-indigo-500 focus:outline-none"
            />
            <button
              onClick={handleAdd}
              className="rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-500"
            >
              Add
            </button>
          </div>
        </div>
      )}

      {/* Flashcard Area */}
      <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
        {isLoading ? (
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
        ) : cards.length === 0 ? (
          <div className="text-center">
            <p className="text-lg font-medium text-gray-300">No flashcards yet</p>
            <p className="mt-2 text-sm text-gray-500">
              Start a learning session and extract concepts to auto-create flashcards,
              or add them manually above.
            </p>
          </div>
        ) : current ? (
          <>
            {/* Progress */}
            <p className="text-xs text-gray-600">
              {currentIndex + 1} of {cards.length}
            </p>

            {/* Card */}
            <div
              className="relative h-64 w-full max-w-lg cursor-pointer perspective-1000"
              onClick={() => setIsFlipped(!isFlipped)}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${current.id}-${isFlipped}`}
                  initial={{ rotateY: isFlipped ? -90 : 90, opacity: 0 }}
                  animate={{ rotateY: 0, opacity: 1 }}
                  exit={{ rotateY: isFlipped ? 90 : -90, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="absolute inset-0 flex items-center justify-center rounded-2xl border border-gray-700 bg-gray-800 p-8 shadow-xl"
                >
                  <div className="text-center">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                      {isFlipped ? "Answer" : "Question"}
                    </p>
                    <p className="text-lg leading-relaxed text-gray-200">
                      {isFlipped ? current.back : current.front}
                    </p>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-4">
              <button
                onClick={goPrev}
                className="rounded-lg border border-gray-700 p-2 text-gray-400 hover:bg-gray-800 hover:text-gray-200"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                onClick={() => setIsFlipped(!isFlipped)}
                className="flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
              >
                <RotateCw size={14} />
                Flip
              </button>
              <button
                onClick={shuffle}
                className="rounded-lg border border-gray-700 p-2 text-gray-400 hover:bg-gray-800 hover:text-gray-200"
              >
                <Shuffle size={20} />
              </button>
              <button
                onClick={goNext}
                className="rounded-lg border border-gray-700 p-2 text-gray-400 hover:bg-gray-800 hover:text-gray-200"
              >
                <ChevronRight size={20} />
              </button>
            </div>

            {/* Source + Delete */}
            <div className="flex items-center gap-3">
              <p className="text-xs text-gray-600">
                Source: {current.source === "ai_card" ? "AI-generated" : "Manual"}
              </p>
              <button
                onClick={async () => {
                  if (!confirm("Delete this flashcard? This also removes the linked concept, mindmap nodes, and wiki page.")) return;
                  try {
                    await deleteFlashcard(current.id);
                    toast.success("Flashcard deleted");
                    if (currentIndex >= cards.length - 1) {
                      setCurrentIndex(Math.max(0, cards.length - 2));
                    }
                    refetch();
                  } catch { toast.error("Delete failed"); }
                }}
                className="text-xs text-red-400 hover:text-red-300 transition-colors"
              >
                Delete
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
