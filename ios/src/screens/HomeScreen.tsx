import React, { useState, useMemo } from "react";
import { View, Text, ScrollView, Pressable, Dimensions } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useNavigation } from "@react-navigation/native";
import { fetchTopicTree, fetchDueItems, fetchReviewCalendar } from "@studying-app/shared";
import type { CalendarDay } from "@studying-app/shared";
import { MessageSquare, Layers, GitGraph, BookOpen, ChevronLeft, ChevronRight } from "lucide-react-native";
import { format } from "date-fns";

const W = Dimensions.get("window").width;

// ── Calendar helpers ─────────────────────────────────────────────
function getIntensityByRatio(ratio: number): string {
  if (ratio === 0) return "#1e1f22";
  if (ratio <= 0.25) return "rgba(88,101,242,0.2)";
  if (ratio <= 0.5) return "rgba(88,101,242,0.4)";
  if (ratio <= 0.75) return "rgba(88,101,242,0.65)";
  return "rgba(88,101,242,0.9)";
}
function getIntensity(count: number, max: number): string {
  if (count === 0) return "#1e1f22";
  const ratio = max > 0 ? Math.sqrt(count / max) : 1;
  return getIntensityByRatio(ratio);
}

// Card dimensions
const GAP = 10;
const PAD = 16;
const CARD_W = (W - PAD * 2 - GAP) / 2;

export default function HomeScreen() {
  const nav = useNavigation<any>();
  const [monthOffset, setMonthOffset] = useState(0);

  const { data: topics } = useQuery({ queryKey: ["topicTree"], queryFn: () => fetchTopicTree() });
  const { data: due } = useQuery({ queryKey: ["dueItems"], queryFn: () => fetchDueItems(120) });
  const { data: calendar } = useQuery({ queryKey: ["reviews-calendar"], queryFn: () => fetchReviewCalendar(84) });

  const flatTopics = useMemo(() => {
    const r: Array<{ id: string; name: string; icon: string }> = [];
    function walk(items: typeof topics) {
      if (!items) return;
      for (const t of items) { r.push({ id: t.id, name: t.name, icon: t.icon || "📝" }); walk((t as any).children); }
    }
    walk(topics);
    return r.slice(0, 6);
  }, [topics]);

  const firstTopic = flatTopics[0];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#1e1f22" }} contentContainerStyle={{ paddingHorizontal: PAD, paddingTop: 24, paddingBottom: 40 }}>
      {/* ── Title ── */}
      <Text style={{ color: "#dbdee1", fontSize: 24, fontWeight: "800", letterSpacing: -0.3, marginBottom: 16 }}>Home</Text>

      {/* ── 2×2 Action Cards ── */}
      {/* Row 1 */}
      <View style={{ flexDirection: "row", marginBottom: GAP }}>
        <Pressable
          onPress={() => firstTopic ? nav.navigate("Topic", { topicId: firstTopic.id, topicName: firstTopic.name }) : {}}
          style={{
            width: CARD_W,
            flexDirection: "row", alignItems: "center",
            backgroundColor: "#2b2d31", borderRadius: 12, borderWidth: 1, borderColor: "#3f4147",
            paddingHorizontal: 14, paddingVertical: 18,
          }}>
          <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: "rgba(88,101,242,0.15)", alignItems: "center", justifyContent: "center", marginRight: 12 }}>
            <MessageSquare size={18} color="#5865f2" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: "#dbdee1", fontSize: 14, fontWeight: "500" }}>Learn</Text>
            <Text style={{ color: "#949ba4", fontSize: 12 }}>Chat with AI</Text>
          </View>
        </Pressable>
        <View style={{ width: GAP }} />
        <Pressable
          onPress={() => nav.navigate("Review")}
          style={{
            width: CARD_W,
            flexDirection: "row", alignItems: "center",
            backgroundColor: due?.total_due ? "rgba(88,101,242,0.08)" : "#2b2d31",
            borderRadius: 12, borderWidth: 1,
            borderColor: due?.total_due ? "rgba(88,101,242,0.25)" : "#3f4147",
            paddingHorizontal: 14, paddingVertical: 18,
          }}>
          <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: "rgba(88,101,242,0.15)", alignItems: "center", justifyContent: "center", marginRight: 12 }}>
            <Layers size={18} color="#5865f2" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: "#dbdee1", fontSize: 14, fontWeight: "500" }}>Review</Text>
            <Text style={{ color: "#949ba4", fontSize: 12 }}>{due?.total_due ?? 0} items due</Text>
          </View>
        </Pressable>
      </View>
      {/* Row 2 */}
      <View style={{ flexDirection: "row", marginBottom: 24 }}>
        <Pressable
          onPress={() => {}}
          style={{
            width: CARD_W,
            flexDirection: "row", alignItems: "center",
            backgroundColor: "#2b2d31", borderRadius: 12, borderWidth: 1, borderColor: "#3f4147",
            paddingHorizontal: 14, paddingVertical: 18,
          }}>
          <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: "rgba(88,101,242,0.15)", alignItems: "center", justifyContent: "center", marginRight: 12 }}>
            <GitGraph size={18} color="#5865f2" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: "#dbdee1", fontSize: 14, fontWeight: "500" }}>Graph</Text>
            <Text style={{ color: "#949ba4", fontSize: 12 }}>See relationships</Text>
          </View>
        </Pressable>
        <View style={{ width: GAP }} />
        <Pressable
          onPress={() => {}}
          style={{
            width: CARD_W,
            flexDirection: "row", alignItems: "center",
            backgroundColor: "#2b2d31", borderRadius: 12, borderWidth: 1, borderColor: "#3f4147",
            paddingHorizontal: 14, paddingVertical: 18,
          }}>
          <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: "rgba(88,101,242,0.15)", alignItems: "center", justifyContent: "center", marginRight: 12 }}>
            <BookOpen size={18} color="#5865f2" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: "#dbdee1", fontSize: 14, fontWeight: "500" }}>Notebook</Text>
            <Text style={{ color: "#949ba4", fontSize: 12 }}>Browse your wiki</Text>
          </View>
        </Pressable>
      </View>

      {/* ── Review Calendar ── */}
      {calendar && (
        <View style={{ marginBottom: 20 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <Text style={{ color: "#949ba4", fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1 }}>
              Reviews
            </Text>
            <Text style={{ color: "#949ba4", fontSize: 11 }}>
              {calendar.overdue > 0 ? `${calendar.overdue} overdue` : ""}
            </Text>
          </View>
          <View style={{ backgroundColor: "#2b2d31", borderRadius: 14, borderWidth: 1, borderColor: "#3f4147", padding: 12 }}>
            <CalendarGrid calendar={calendar.calendar} maxCount={calendar.max_count}
              monthOffset={monthOffset} onPrev={() => setMonthOffset(o => o - 1)}
              onNext={() => setMonthOffset(o => o + 1)} onToday={() => setMonthOffset(0)} />
          </View>
        </View>
      )}

      {/* ── Topics ── */}
      {flatTopics.length > 0 && (
        <View>
          <Text style={{ color: "#949ba4", fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>
            Topics
          </Text>
          <View style={{ backgroundColor: "#2b2d31", borderRadius: 14, borderWidth: 1, borderColor: "#3f4147", overflow: "hidden" }}>
            {flatTopics.map((t, i) => (
              <Pressable key={t.id}
                onPress={() => nav.navigate("Topic", { topicId: t.id, topicName: t.name })}
                style={({ pressed }) => ({
                  flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 14,
                  backgroundColor: pressed ? "#35373c" : "transparent",
                  borderBottomWidth: i < flatTopics.length - 1 ? 1 : 0, borderBottomColor: "#3f4147",
                })}>
                <Text style={{ fontSize: 16, marginRight: 10 }}>{t.icon}</Text>
                <Text style={{ color: "#dbdee1", fontSize: 13, fontWeight: "500", flex: 1 }} numberOfLines={1}>{t.name}</Text>
                <ChevronRight size={14} color="#949ba4" />
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

// ── Calendar Grid ────────────────────────────────────────────────
function CalendarGrid({ calendar, maxCount, monthOffset, onPrev, onNext, onToday }: {
  calendar: CalendarDay[]; maxCount: number;
  monthOffset: number; onPrev: () => void; onNext: () => void; onToday: () => void;
}) {
  const t = new Date();
  const target = new Date(t.getFullYear(), t.getMonth() + monthOffset, 1);
  const yr = target.getFullYear(), mo = target.getMonth();
  const monthName = format(target, "MMMM yyyy");
  const daysInMonth = new Date(yr, mo + 1, 0).getDate();
  const firstDow = new Date(yr, mo, 1).getDay();
  const startOffset = firstDow === 0 ? 6 : firstDow - 1;
  const lookup: Record<string, number> = {};
  for (const d of calendar) lookup[d.date] = d.count;

  const cells: { label: string; date: string; count: number; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    if (i < startOffset) { cells.push({ label: "", date: "", count: 0, inMonth: false }); continue; }
    const d = i - startOffset + 1;
    if (d <= daysInMonth) {
      const ds = `${yr}-${String(mo + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ label: String(d), date: ds, count: lookup[ds] || 0, inMonth: true });
    } else { cells.push({ label: "", date: "", count: 0, inMonth: false }); }
  }

  return (
    <View>
      {/* Month nav */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <Text style={{ color: "#dbdee1", fontSize: 12, fontWeight: "600" }}>{monthName}</Text>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Pressable onPress={onPrev} hitSlop={8} style={{ padding: 4, marginRight: 2 }}><ChevronLeft size={16} color="#949ba4" /></Pressable>
          <Pressable onPress={onToday} style={{ paddingHorizontal: 6, paddingVertical: 2 }}><Text style={{ color: "#949ba4", fontSize: 10 }}>Today</Text></Pressable>
          <Pressable onPress={onNext} hitSlop={8} style={{ padding: 4, marginLeft: 2 }}><ChevronRight size={16} color="#949ba4" /></Pressable>
        </View>
      </View>
      {/* Day headers */}
      <View style={{ flexDirection: "row", marginBottom: 4 }}>
        {["M","T","W","T","F","S","S"].map((d, i) => (
          <View key={i} style={{ flex: 1, alignItems: "center" }}>
            <Text style={{ color: "#949ba4", fontSize: 10, fontWeight: "600" }}>{d}</Text>
          </View>
        ))}
      </View>
      {/* Grid */}
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {cells.map((c, i) => (
          <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 1 }}>
            <View style={{ flex: 1, borderRadius: 5, backgroundColor: c.inMonth ? getIntensity(c.count, maxCount) : "transparent", alignItems: "center", justifyContent: "center" }}>
              {c.inMonth ? <Text style={{ color: c.count > 0 ? "#fff" : "#949ba4", fontSize: 11, fontWeight: c.count > 0 ? "600" : "400" }}>{c.label}</Text> : null}
            </View>
          </View>
        ))}
      </View>
      {/* Legend */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: 10 }}>
        <Text style={{ color: "#949ba4", fontSize: 10, marginRight: 4 }}>Less</Text>
        {[0, 0.25, 0.5, 0.75, 1].map((r) => <View key={r} style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: getIntensityByRatio(r), marginRight: 4 }} />)}
        <Text style={{ color: "#949ba4", fontSize: 10 }}>More</Text>
      </View>
    </View>
  );
}
