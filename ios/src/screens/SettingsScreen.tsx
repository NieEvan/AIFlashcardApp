import React, { useState } from "react";
import { View, Text, TextInput, Pressable, ScrollView } from "react-native";
import { configureApiBaseUrl } from "@studying-app/shared";
import { Save, Server, Download, Upload } from "lucide-react-native";
import { C } from "../config/theme";

export default function SettingsScreen() {
  const [serverUrl, setServerUrl] = useState("http://localhost:8000/api/v1");

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <Text style={{ color: C.text, fontSize: 24, fontWeight: "800", letterSpacing: -0.3, marginBottom: 20 }}>Settings</Text>

      {/* Server Connection — matching web Section pattern */}
      <View style={{ backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 16, marginBottom: 14 }}>
        <Text style={{ color: C.muted, fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 12 }}>Server Connection</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <Server size={16} color={C.accent} />
          <Text style={{ color: C.text, fontSize: 13, fontWeight: "500" }}>Backend API URL</Text>
        </View>
        <TextInput
          value={serverUrl} onChangeText={setServerUrl}
          placeholder="http://192.168.x.x:8000/api/v1"
          placeholderTextColor={C.tertiary}
          autoCapitalize="none" autoCorrect={false}
          style={{ backgroundColor: C.input, borderRadius: 10, borderWidth: 1, borderColor: C.border, color: C.text, fontSize: 13, paddingHorizontal: 14, paddingVertical: 10, fontFamily: "monospace" }}
        />
        <Pressable onPress={() => configureApiBaseUrl(serverUrl.trim())}
          style={({ pressed }) => ({
            flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
            backgroundColor: pressed ? C.accentHover : C.accent, borderRadius: 10, paddingVertical: 10, marginTop: 10,
          })}>
          <Save size={14} color="#fff" />
          <Text style={{ color: "#fff", fontSize: 13, fontWeight: "600" }}>Save & Connect</Text>
        </Pressable>
      </View>

      {/* Data section — matching web */}
      <View style={{ backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 16, marginBottom: 14 }}>
        <Text style={{ color: C.muted, fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 12 }}>Data</Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable style={({ pressed }) => ({
            flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
            backgroundColor: pressed ? C.hover : "transparent", borderRadius: 10, paddingVertical: 10,
            borderWidth: 1, borderColor: C.border,
          })}>
            <Download size={14} color={C.muted} />
            <Text style={{ color: C.text, fontSize: 13, fontWeight: "500" }}>Export</Text>
          </Pressable>
          <Pressable style={({ pressed }) => ({
            flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
            backgroundColor: pressed ? C.hover : "transparent", borderRadius: 10, paddingVertical: 10,
            borderWidth: 1, borderColor: C.border,
          })}>
            <Upload size={14} color={C.muted} />
            <Text style={{ color: C.text, fontSize: 13, fontWeight: "500" }}>Import</Text>
          </Pressable>
        </View>
      </View>

      {/* How to connect */}
      <View style={{ backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 16 }}>
        <Text style={{ color: C.muted, fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 10 }}>How to Connect</Text>
        <Text style={{ color: C.muted, fontSize: 12, lineHeight: 20 }}>
          1. Start the backend on your computer{"\n"}
          2. Find your computer's LAN IP (e.g. 192.168.1.100){"\n"}
          3. Enter it above with port 8000{"\n"}
          4. Both devices must be on the same WiFi{"\n"}
          5. Tap Save & Connect
        </Text>
      </View>
    </ScrollView>
  );
}
