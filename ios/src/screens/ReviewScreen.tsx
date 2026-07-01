import React, { useState, useCallback } from "react";
import { View, Text, Pressable, ScrollView, ActivityIndicator } from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchDueItems, startReviewSession, submitAnswer, completeSession,
  type ReviewItemData, type AnswerResult, type SessionStats,
} from "@studying-app/shared";
import { CheckCircle, XCircle, TrendingUp } from "lucide-react-native";
import { C } from "../config/theme";

type Screen = "setup" | "active" | "results";

export default function ReviewScreen() {
  const qc = useQueryClient();
  const [screen, setScreen] = useState<Screen>("setup");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [items, setItems] = useState<ReviewItemData[]>([]);
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<ResultEntry[]>([]);
  const [stats, setStats] = useState<SessionStats | null>(null);

  const { data: due, isLoading } = useQuery({
    queryKey: ["dueItems"], queryFn: () => fetchDueItems(),
  });

  const startMut = useMutation({
    mutationFn: async () => {
      const ids = due?.groups?.flatMap((g) => g.items.map((i) => i.id)) ?? [];
      return startReviewSession(ids);
    },
    onSuccess: (d) => { setSessionId(d.session_id); setItems(d.items); setIdx(0); setResults([]); setScreen("active"); },
  });

  const handleAnswer = useCallback(async (given: string, correct: boolean, rating: number) => {
    if (!sessionId) return;
    const item = items[idx];
    let result: AnswerResult | null = null;
    try { result = await submitAnswer(sessionId, item.id, given, correct); } catch {}
    const entry: ResultEntry = { item, givenAnswer: given, result, isCorrect: correct, rating };
    setResults((p) => [...p, entry]);
    if (rating === 1) setItems((p) => [...p, item]);
    if (idx + 1 < items.length) { setIdx((i) => i + 1); }
    else {
      try { const s = await completeSession(sessionId); setStats(s); }
      catch { setStats({ session_id: sessionId, total: items.length, correct: [...results, entry].filter((r) => r.isCorrect).length, accuracy: 0, average_rating: 0, completed_at: new Date().toISOString() }); }
      qc.invalidateQueries({ queryKey: ["dueItems"] });
      setScreen("results");
    }
  }, [sessionId, items, idx, qc]);

  // ── Setup (matching web SetupScreen) ──
  if (screen === "setup") {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, paddingTop: 24 }}>
        <Text style={{ color: C.text, fontSize: 24, fontWeight: "800", letterSpacing: -0.3, marginBottom: 24 }}>Review</Text>

        {/* Hero card */}
        <View style={{ backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 24, alignItems: "center", marginBottom: 24 }}>
          <Text style={{ color: C.text, fontSize: 16, fontWeight: "700", marginBottom: 8 }}>Spaced Repetition Review</Text>
          <Text style={{ color: C.muted, fontSize: 13, textAlign: "center", marginBottom: 4 }}>
            {isLoading ? "Checking for due reviews..." :
             (due?.total_due ?? 0) === 0 ? "Nothing due right now! You're all caught up." :
             `${due?.total_due} item(s) due across ${due?.groups?.length ?? 0} topic(s).`}
          </Text>
          <Pressable onPress={() => startMut.mutate()} disabled={startMut.isPending || (due?.total_due ?? 0) === 0}
            style={({ pressed }) => ({
              backgroundColor: pressed ? C.accentHover : C.accent,
              borderRadius: 10, paddingHorizontal: 32, paddingVertical: 13, marginTop: 20,
              opacity: (due?.total_due ?? 0) === 0 ? 0.45 : pressed ? 0.9 : 1,
            })}>
            {startMut.isPending ? <ActivityIndicator size="small" color="#fff" /> : <Text style={{ color: "#fff", fontSize: 14, fontWeight: "600" }}>Start Review</Text>}
          </Pressable>
        </View>

        {/* Due by Topic */}
        {due?.groups && due.groups.length > 0 && (
          <View>
            <Text style={{ color: C.muted, fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 12 }}>Due by Topic</Text>
            {due.groups.map((g: any) => (
              <View key={g.topic_id} style={{ backgroundColor: C.card, borderRadius: 12, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: C.border }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ color: C.text, fontSize: 14, fontWeight: "500" }}>{g.topic_name}</Text>
                  <View style={{ backgroundColor: "rgba(88,101,242,0.2)", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 }}>
                    <Text style={{ color: C.accent, fontSize: 12, fontWeight: "600" }}>{g.total} due</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    );
  }

  // ── Results (matching web ResultsScreen) ──
  if (screen === "results" && stats) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16 }}>
        <View style={{ backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 24, alignItems: "center", marginBottom: 16 }}>
          <Text style={{ color: C.text, fontSize: 36, fontWeight: "800" }}>{stats.accuracy}%</Text>
          <Text style={{ color: C.muted, fontSize: 13, marginTop: 4 }}>{stats.correct}/{stats.total} correct</Text>
          <Text style={{ color: C.tertiary, fontSize: 11, marginTop: 2 }}>Avg rating: {stats.average_rating}</Text>
        </View>

        <Text style={{ color: C.muted, fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 10 }}>Item Breakdown</Text>
        {results.map((r, i) => (
          <View key={i} style={{ backgroundColor: C.card, borderRadius: 12, padding: 12, marginBottom: 6, borderWidth: 1, borderColor: C.border, flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
            {r.isCorrect ? <CheckCircle size={16} color={C.green} style={{ marginTop: 1 }} /> : <XCircle size={16} color={C.danger} style={{ marginTop: 1 }} />}
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.text, fontSize: 13 }} numberOfLines={2}>{r.item.flashcard?.front || "Unknown item"}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
                <TrendingUp size={10} color={C.muted} />
                <Text style={{ color: C.muted, fontSize: 11 }}>Rating: {r.rating}/4</Text>
              </View>
            </View>
          </View>
        ))}

        <Pressable onPress={() => { setScreen("setup"); setSessionId(null); setStats(null); }}
          style={({ pressed }) => ({
            backgroundColor: pressed ? C.accentHover : C.accent, borderRadius: 10, paddingVertical: 13, alignItems: "center", marginTop: 16,
          })}>
          <Text style={{ color: "#fff", fontSize: 14, fontWeight: "600" }}>Back to Dashboard</Text>
        </Pressable>
      </ScrollView>
    );
  }

  // ── Active (matching web ActiveReviewScreen) ──
  const item = items[idx];
  if (!item?.flashcard) return <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={C.accent} /></View>;
  const fc = item.flashcard;
  const [revealed, setRevealed] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {/* Progress — matching web */}
      <View style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
        <Text style={{ color: C.muted, fontSize: 12, textAlign: "center" }}>Question {idx + 1} of {items.length}</Text>
        <View style={{ height: 4, backgroundColor: C.hover, borderRadius: 2, marginTop: 6 }}>
          <View style={{ height: 4, backgroundColor: C.accent, borderRadius: 2, width: `${((idx + 1) / items.length) * 100}%` }} />
        </View>
      </View>

      {/* Card — matching web card */}
      <View style={{ flex: 1, paddingHorizontal: 16, paddingVertical: 8 }}>
        <Pressable onPress={() => setRevealed(!revealed)}
          style={{ flex: 1, backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center", padding: 24 }}>
          <Text style={{ color: C.muted, fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 12 }}>
            {revealed ? "Answer" : "Question"}
          </Text>
          <Text style={{ color: C.text, fontSize: 17, textAlign: "center", lineHeight: 24 }}>{revealed ? fc.back : fc.front}</Text>
        </Pressable>
      </View>

      {/* Rating buttons — matching web grid */}
      {revealed ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 32, gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {[
              { rating: 1, label: "Again", color: "#da373c" },
              { rating: 2, label: "Hard", color: "#f0b232" },
              { rating: 3, label: "Good", color: "#23a55a" },
              { rating: 4, label: "Easy", color: "#5865f2" },
            ].map(({ rating, label, color }) => (
              <Pressable key={rating} onPress={() => { handleAnswer(fc.back, rating >= 3, rating); setRevealed(false); }}
                style={({ pressed }) => ({
                  flex: 1, backgroundColor: `${color}20`, borderRadius: 10, paddingVertical: 13, alignItems: "center",
                  borderWidth: 1, borderColor: color, opacity: pressed ? 0.7 : 1,
                })}>
                <Text style={{ color, fontSize: 13, fontWeight: "700" }}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={{ color: C.tertiary, fontSize: 11, textAlign: "center" }}>Tap a rating to continue</Text>
        </View>
      ) : (
        <View style={{ paddingBottom: 32, alignItems: "center" }}>
          <Text style={{ color: C.tertiary, fontSize: 11 }}>Tap the card to reveal the answer</Text>
        </View>
      )}
    </View>
  );
}

interface ResultEntry {
  item: ReviewItemData;
  givenAnswer: string;
  result: AnswerResult | null;
  isCorrect: boolean;
  rating: number;
}
