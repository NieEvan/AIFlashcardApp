import React from "react";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { RefreshCw, Settings } from "lucide-react-native";
import { View, Pressable } from "react-native";
import { C } from "../config/theme";

import HomeScreen from "../screens/HomeScreen";
import TopicScreen from "../screens/TopicScreen";
import LearningScreen from "../screens/LearningScreen";
import FlashcardsScreen from "../screens/FlashcardsScreen";
import ReviewScreen from "../screens/ReviewScreen";
import SettingsScreen from "../screens/SettingsScreen";

const Stack = createNativeStackNavigator();

const StudaiTheme = {
  ...DefaultTheme,
  dark: true,
  colors: {
    ...DefaultTheme.colors,
    primary: C.accent,
    background: C.bg,
    card: C.sidebar,
    text: C.text,
    border: C.border,
    notification: C.accent,
  },
};

export default function RootNavigator() {
  return (
    <NavigationContainer theme={StudaiTheme}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: C.sidebar },
          headerTintColor: C.text,
          headerTitleStyle: { fontSize: 15, fontWeight: "600" },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: C.bg },
        }}
      >
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={({ navigation }) => ({
            headerTitle: "",
            headerStyle: { backgroundColor: C.bg },
            headerShadowVisible: false,
            headerRight: () => (
              <View style={{ flexDirection: "row", gap: 8, paddingRight: 4 }}>
                <Pressable
                  onPress={() => navigation.navigate("Review")}
                  hitSlop={8}
                  style={({ pressed }) => ({
                    width: 34, height: 34, borderRadius: 17,
                    backgroundColor: pressed ? C.hover : C.sidebar,
                    alignItems: "center", justifyContent: "center",
                    borderWidth: 1, borderColor: C.border,
                  })}
                >
                  <RefreshCw size={16} color={C.muted} />
                </Pressable>
                <Pressable
                  onPress={() => navigation.navigate("Settings")}
                  hitSlop={8}
                  style={({ pressed }) => ({
                    width: 34, height: 34, borderRadius: 17,
                    backgroundColor: pressed ? C.hover : C.sidebar,
                    alignItems: "center", justifyContent: "center",
                    borderWidth: 1, borderColor: C.border,
                  })}
                >
                  <Settings size={16} color={C.muted} />
                </Pressable>
              </View>
            ),
          })}
        />
        <Stack.Screen name="Topic" component={TopicScreen} options={{ title: "" }} />
        <Stack.Screen name="Learning" component={LearningScreen} options={{ title: "" }} />
        <Stack.Screen name="Flashcards" component={FlashcardsScreen} options={{ title: "" }} />
        <Stack.Screen name="Review" component={ReviewScreen} options={{ title: "" }} />
        <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: "" }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
