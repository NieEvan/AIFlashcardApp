import React, { useState } from "react";
import { View, Text, Pressable, TextInput } from "react-native";
import { useRoute, type RouteProp } from "@react-navigation/native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchFlashcards, createFlashcard, deleteFlashcard } from "@studying-app/shared";
import { ChevronLeft, ChevronRight, Shuffle, RotateCw, Plus, Trash2 } from "lucide-react-native";
import { C } from "../config/theme";

type Params = { Flashcards: { topicId: string; topicName: string } };

export default function FlashcardsScreen() {
  const route = useRoute<RouteProp<Params, "Flashcards">>();
  const { topicId, topicName } = route.params;
  const qc = useQueryClient();
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [adding, setAdding] = useState(false);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");

  const { data: cards = [], refetch } = useQuery({
    queryKey: ["flashcards", topicId],
    queryFn: () => fetchFlashcards(topicId),
  });

  const addMutation = useMutation({
    mutationFn: () => createFlashcard(topicId, front, back),
    onSuccess: () => { refetch(); setFront(""); setBack(""); setAdding(false); },
  });

  const delMutation = useMutation({
    mutationFn: (id: string) => deleteFlashcard(id),
    onSuccess: () => { if (idx >= cards.length - 1) setIdx(Math.max(0, idx - 1)); refetch(); },
  });

  const current = cards[idx];

  // Empty state — matching web
  if (!cards.length) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Text style={{ color: C.text, fontSize: 16, fontWeight: "600", marginBottom: 6 }}>No flashcards yet</Text>
        <Text style={{ color: C.muted, fontSize: 13, textAlign: "center" }}>
          Start a learning session and extract concepts{'\n'}to auto-create flashcards, or add them manually.
        </Text>
        <Pressable onPress={() => setAdding(true)}
          style={({ pressed }) => ({
            flexDirection: "row", alignItems: "center", gap: 6,
            backgroundColor: pressed ? C.accentHover : C.accent, borderRadius: 10, paddingHorizontal: 20, paddingVertical: 10, marginTop: 16,
          })}>
          <Plus size={14} color="#fff" />
          <Text style={{ color: "#fff", fontSize: 13, fontWeight: "600" }}>Add Card</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {/* Header bar — matching web: back, topic, add button */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.border }}>
        <View>
          <Text style={{ color: C.text, fontSize: 13, fontWeight: "600" }}>{topicName}</Text>
          <Text style={{ color: C.muted, fontSize: 11 }}>{cards.length} cards · Tap to flip</Text>
        </View>
        <Pressable onPress={() => setAdding(!adding)}
          style={({ pressed }) => ({
            flexDirection: "row", alignItems: "center", gap: 4,
            backgroundColor: pressed ? C.hover : "transparent", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5,
            borderWidth: 1, borderColor: C.border,
          })}>
          <Plus size={14} color={C.muted} />
          <Text style={{ color: C.text, fontSize: 12 }}>Add Card</Text>
        </Pressable>
      </View>

      {/* Add form — matching web inline form */}
      {adding && (
        <View style={{ padding: 12, borderBottomWidth: 1, borderColor: C.border, backgroundColor: C.card }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TextInput value={front} onChangeText={setFront} placeholder="Front (question)" placeholderTextColor={C.tertiary}
              style={{ flex: 1, backgroundColor: C.input, borderRadius: 10, borderWidth: 1, borderColor: C.border, color: C.text, fontSize: 12, paddingHorizontal: 10, paddingVertical: 8 }} />
            <TextInput value={back} onChangeText={setBack} placeholder="Back (answer)" placeholderTextColor={C.tertiary}
              style={{ flex: 1, backgroundColor: C.input, borderRadius: 10, borderWidth: 1, borderColor: C.border, color: C.text, fontSize: 12, paddingHorizontal: 10, paddingVertical: 8 }} />
            <Pressable onPress={() => addMutation.mutate()}
              style={({ pressed }) => ({
                backgroundColor: pressed ? C.accentHover : C.accent, borderRadius: 10, paddingHorizontal: 14, justifyContent: "center",
              })}>
              <Text style={{ color: "#fff", fontSize: 12, fontWeight: "600" }}>Add</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Card area — matching web */}
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 20 }}>
        {/* Progress */}
        <Text style={{ color: C.tertiary, fontSize: 11, marginBottom: 12 }}>{idx + 1} of {cards.length}</Text>

        {/* Card */}
        <Pressable onPress={() => setFlipped(!flipped)}
          style={{
            width: "100%", maxWidth: 400, aspectRatio: 1.5, borderRadius: 16,
            backgroundColor: C.card, borderWidth: 1, borderColor: C.border,
            alignItems: "center", justifyContent: "center", padding: 24,
          }}>
          <Text style={{ color: C.muted, fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 12 }}>
            {flipped ? "Answer" : "Question"}
          </Text>
          <Text style={{ color: C.text, fontSize: 17, textAlign: "center", lineHeight: 24 }}>
            {flipped ? current.back : current.front}
          </Text>
        </Pressable>

        {/* Controls — matching web */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 20 }}>
          <Pressable onPress={() => { setFlipped(false); setIdx((idx - 1 + cards.length) % cards.length); }}
            style={{ padding: 8, borderRadius: 10, borderWidth: 1, borderColor: C.border }}>
            <ChevronLeft size={20} color={C.muted} />
          </Pressable>
          <Pressable onPress={() => setFlipped(!flipped)}
            style={({ pressed }) => ({
              flexDirection: "row", alignItems: "center", gap: 6,
              backgroundColor: pressed ? C.accentHover : C.accent, borderRadius: 10, paddingHorizontal: 18, paddingVertical: 10,
            })}>
            <RotateCw size={14} color="#fff" />
            <Text style={{ color: "#fff", fontSize: 13, fontWeight: "600" }}>Flip</Text>
          </Pressable>
          <Pressable onPress={() => { setFlipped(false); setIdx(Math.floor(Math.random() * cards.length)); }}
            style={{ padding: 8, borderRadius: 10, borderWidth: 1, borderColor: C.border }}>
            <Shuffle size={20} color={C.muted} />
          </Pressable>
          <Pressable onPress={() => { setFlipped(false); setIdx((idx + 1) % cards.length); }}
            style={{ padding: 8, borderRadius: 10, borderWidth: 1, borderColor: C.border }}>
            <ChevronRight size={20} color={C.muted} />
          </Pressable>
        </View>

        {/* Source + Delete — matching web */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, marginTop: 16 }}>
          <Text style={{ color: C.tertiary, fontSize: 11 }}>Source: {current.source === "ai_card" ? "AI-generated" : "Manual"}</Text>
          <Pressable onPress={() => delMutation.mutate(current.id)}
            style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Trash2 size={12} color={C.danger} />
            <Text style={{ color: C.danger, fontSize: 11 }}>Delete</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
