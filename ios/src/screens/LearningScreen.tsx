import React, { useState, useRef, useEffect, useMemo } from "react";
import { View, Text, FlatList, TextInput, Pressable, KeyboardAvoidingView, Platform } from "react-native";
import { useRoute, type RouteProp } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import { getCurrentSession, createSession, generateCard, applyCard } from "@studying-app/shared";
import { useStreamingChat } from "@studying-app/shared";
import { createRNStreamAdapter } from "../config/sse";
import { Send, StopCircle, Sparkles } from "lucide-react-native";
import type { Message } from "@studying-app/shared";
import { C } from "../config/theme";

type Params = { Learning: { topicId: string; topicName: string } };

export default function LearningScreen() {
  const route = useRoute<RouteProp<Params, "Learning">>();
  const { topicId, topicName } = route.params;
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const flatRef = useRef<FlatList<Message>>(null);
  const rnAdapter = useMemo(() => createRNStreamAdapter(), []);

  const { data: session } = useQuery({
    queryKey: ["session", topicId],
    queryFn: async () => {
      try { return await getCurrentSession(topicId); }
      catch { return await createSession(topicId); }
    },
  });
  useEffect(() => { if (session?.id) setSessionId(session.id); }, [session?.id]);

  const { messages, isStreaming, sendMessage, cancelStream, setMessages } =
    useStreamingChat(sessionId, { adapter: rnAdapter });
  useEffect(() => { if (session?.messages?.length) setMessages(session.messages); }, [session?.id]);

  const handleSend = () => { if (!input.trim() || isStreaming) return; sendMessage(input.trim()); setInput(""); };

  const handleGenerate = async () => {
    if (!sessionId) return;
    try { const card = await generateCard(sessionId); await applyCard(sessionId, card.structured_data); }
    catch (e) { console.error(e); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      {/* Header bar — matching web: back, topic name, Generate Card button */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.border }}>
        <View>
          <Text style={{ color: C.text, fontSize: 13, fontWeight: "600" }}>{topicName || "Learning"}</Text>
        </View>
        <Pressable onPress={handleGenerate} disabled={messages.length < 2}
          style={({ pressed }) => ({
            flexDirection: "row", alignItems: "center", gap: 5,
            backgroundColor: messages.length < 2 ? C.hover : pressed ? C.accentHover : C.accent,
            borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6,
            opacity: messages.length < 2 ? 0.5 : 1,
          })}>
          <Sparkles size={13} color="#fff" />
          <Text style={{ color: "#fff", fontSize: 12, fontWeight: "600" }}>Generate Card</Text>
        </Pressable>
      </View>

      {/* Chat messages — matching web ChatWindow */}
      <FlatList
        ref={flatRef}
        data={messages}
        keyExtractor={(_, i) => String(i)}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingVertical: 8 }}
        onContentSizeChange={() => flatRef.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => {
          const isUser = item.role === "user";
          return (
            <View style={{ paddingHorizontal: 12, marginVertical: 3 }}>
              <View style={{
                maxWidth: "85%", alignSelf: isUser ? "flex-end" : "flex-start",
                backgroundColor: isUser ? C.input : C.card, borderRadius: 12, padding: 12,
                borderWidth: 1, borderColor: C.border,
              }}>
                <Text style={{ color: C.text, fontSize: 13, lineHeight: 19 }} selectable>
                  {item.content || (isStreaming && !isUser ? "..." : "")}
                </Text>
              </View>
            </View>
          );
        }}
      />

      {/* Input bar — matching web ChatInput */}
      <View style={{ borderTopWidth: 1, borderColor: C.border, padding: 8, paddingBottom: 24 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <TextInput
            value={input} onChangeText={setInput}
            placeholder="Ask about this topic..."
            placeholderTextColor={C.tertiary}
            multiline
            style={{ flex: 1, backgroundColor: C.input, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, color: C.text, fontSize: 13, maxHeight: 100 }}
            onSubmitEditing={handleSend} returnKeyType="send"
          />
          {isStreaming ? (
            <Pressable onPress={cancelStream} hitSlop={8}>
              <StopCircle size={30} color={C.danger} />
            </Pressable>
          ) : (
            <Pressable onPress={handleSend} hitSlop={8}>
              <Send size={30} color={input.trim() ? C.accent : C.border} />
            </Pressable>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
