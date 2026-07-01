import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { useRoute, useNavigation, type RouteProp } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import { fetchTopicTree } from "@studying-app/shared";
import { MessageSquare, RefreshCw, Layers } from "lucide-react-native";
import { C } from "../config/theme";
import type { Topic } from "@studying-app/shared";

type Params = { Topic: { topicId: string; topicName: string } };

export default function TopicScreen() {
  const route = useRoute<RouteProp<Params, "Topic">>();
  const nav = useNavigation<any>();
  const { topicId, topicName } = route.params;

  const { data: topics, isLoading } = useQuery({ queryKey: ["topicTree"], queryFn: fetchTopicTree });

  const topic = useMemo(() => {
    function find(items: Topic[]): Topic | null {
      for (const t of items) {
        if (t.id === topicId) return t;
        const found = find((t as any).children || []);
        if (found) return found;
      }
      return null;
    }
    return topics ? find(topics) : null;
  }, [topics, topicId]);

  if (isLoading) return <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={C.accent} /></View>;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      {/* Header — matches web: black → h1 → description → 2×2 actions */}
      <View style={{ marginBottom: 24 }}>
        <Text style={{ color: C.text, fontSize: 28, fontWeight: "800", letterSpacing: -0.5 }}>{topicName}</Text>
        {topic?.description ? <Text style={{ color: C.muted, fontSize: 13, marginTop: 4 }}>{topic.description}</Text> : null}
      </View>

      {/* Actions — 2×2 grid matching web QuickBtn pattern */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 24 }}>
        <ActionBtn icon={<MessageSquare size={16} color={C.accent} />} label="Learn" onPress={() => nav.navigate("Learning", { topicId, topicName })} />
        <ActionBtn icon={<RefreshCw size={16} color={C.green} />} label="Review" onPress={() => nav.navigate("Review")} />
        <ActionBtn icon={<Layers size={16} color={C.amber} />} label="Flashcards" onPress={() => nav.navigate("Flashcards", { topicId, topicName })} />
        <ActionBtn icon={<Layers size={16} color={C.muted} />} label="Notebook" onPress={() => {}} />
      </View>

      {/* Wiki content placeholder */}
      <Text style={{ color: C.muted, fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 10 }}>Notebook</Text>
      <View style={{ backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 16 }}>
        <Text style={{ color: C.muted, fontSize: 13, textAlign: "center" }}>
          Wiki content loads from the server.{'\n'}Open the web app for full markdown + mermaid rendering.
        </Text>
      </View>
    </ScrollView>
  );
}

function ActionBtn({ icon, label, onPress }: { icon: React.ReactNode; label: string; onPress: () => void }) {
  const w = (Dimensions.get("window").width - 32 - 10) / 2;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({
      width: w, flexDirection: "row", alignItems: "center", gap: 10,
      backgroundColor: pressed ? C.hover : C.card, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14,
      borderWidth: 1, borderColor: C.border,
    })}>
      <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: "rgba(88,101,242,0.15)", alignItems: "center", justifyContent: "center" }}>{icon}</View>
      <Text style={{ color: C.text, fontSize: 13, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}
