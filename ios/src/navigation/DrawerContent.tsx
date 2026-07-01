import React from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import { DrawerContentScrollView, DrawerContentComponentProps } from "@react-navigation/drawer";
import { useQuery } from "@tanstack/react-query";
import { fetchNotebooks, fetchTopicTree } from "@studying-app/shared";
import { Home, BookOpen, RefreshCw, Settings, ChevronDown, ChevronRight } from "lucide-react-native";

export default function DrawerContent(props: DrawerContentComponentProps) {
  const { navigation } = props;
  const [expandedNotebooks, setExpandedNotebooks] = React.useState<Set<string>>(new Set());

  const { data: notebooks } = useQuery({
    queryKey: ["notebooks"],
    queryFn: fetchNotebooks,
  });

  const { data: topicTree } = useQuery({
    queryKey: ["topicTree"],
    queryFn: () => fetchTopicTree(),
  });

  const toggleNotebook = (id: string) => {
    setExpandedNotebooks((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#2b2d31" }}>
      <View style={{ padding: 16, borderBottomWidth: 1, borderColor: "#3f4147" }}>
        <Text style={{ color: "#dbdee1", fontSize: 18, fontWeight: "700" }}>Studai</Text>
      </View>

      <DrawerContentScrollView {...props} style={{ flex: 1 }}>
        {/* Quick links */}
        <Pressable
          onPress={() => navigation.navigate("Home")}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            padding: 12,
            paddingHorizontal: 16,
            backgroundColor: pressed ? "#35373c" : "transparent",
            gap: 12,
          })}
        >
          <Home size={20} color="#949ba4" />
          <Text style={{ color: "#dbdee1", fontSize: 14 }}>Home</Text>
        </Pressable>

        <Pressable
          onPress={() => navigation.navigate("Review")}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            padding: 12,
            paddingHorizontal: 16,
            backgroundColor: pressed ? "#35373c" : "transparent",
            gap: 12,
          })}
        >
          <RefreshCw size={20} color="#949ba4" />
          <Text style={{ color: "#dbdee1", fontSize: 14 }}>Review</Text>
        </Pressable>

        {/* Notebooks & Topics */}
        <View style={{ marginTop: 16, borderTopWidth: 1, borderColor: "#3f4147", paddingTop: 8 }}>
          {notebooks?.map((nb) => (
            <View key={nb.id}>
              <Pressable
                onPress={() => toggleNotebook(nb.id)}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  padding: 10,
                  paddingHorizontal: 16,
                  backgroundColor: pressed ? "#35373c" : "transparent",
                  gap: 8,
                })}
              >
                {expandedNotebooks.has(nb.id) ? (
                  <ChevronDown size={14} color="#949ba4" />
                ) : (
                  <ChevronRight size={14} color="#949ba4" />
                )}
                <Text style={{ color: "#949ba4", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 }}>
                  {nb.icon} {nb.name}
                </Text>
              </Pressable>

              {expandedNotebooks.has(nb.id) &&
                topicTree
                  ?.filter((t) => t.notebook_id === nb.id)
                  .map((topic) => (
                    <Pressable
                      key={topic.id}
                      onPress={() => navigation.navigate("Topic", { topicId: topic.id, topicName: topic.name })}
                      style={({ pressed }) => ({
                        flexDirection: "row",
                        alignItems: "center",
                        padding: 8,
                        paddingLeft: 44,
                        backgroundColor: pressed ? "#35373c" : "transparent",
                        gap: 8,
                      })}
                    >
                      <BookOpen size={14} color="#6d6f78" />
                      <Text style={{ color: "#949ba4", fontSize: 13 }}>{topic.name}</Text>
                    </Pressable>
                  ))}
            </View>
          ))}
        </View>
      </DrawerContentScrollView>

      {/* Bottom */}
      <Pressable
        onPress={() => navigation.navigate("Settings")}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          padding: 12,
          paddingHorizontal: 16,
          borderTopWidth: 1,
          borderColor: "#3f4147",
          backgroundColor: pressed ? "#35373c" : "transparent",
          gap: 12,
        })}
      >
        <Settings size={20} color="#949ba4" />
        <Text style={{ color: "#949ba4", fontSize: 14 }}>Settings</Text>
      </Pressable>
    </View>
  );
}
