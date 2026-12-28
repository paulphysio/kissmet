import { useEffect } from "react";
import { Platform } from "react-native";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { loadStore } from "@/lib/store";
import { loadPulls } from "@/lib/pulls";
import { C } from "@/lib/theme";
import { Sky } from "@/three/Sky";

const web = Platform.OS === "web";
// On the web the pages are see-through so the star field shows behind them.
const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: web ? "transparent" : C.bg, card: C.bg, text: C.ink, border: "transparent", primary: C.ink } };

export default function Layout() {
  useEffect(() => { loadStore(); loadPulls(); }, []);
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      <Sky />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: web ? "transparent" : C.bg }, animation: "fade_from_bottom" }}>
        <Stack.Screen
          name="city"
          options={{
            presentation: "modal", animation: "slide_from_bottom", headerShown: true, title: "Birth city",
            headerStyle: { backgroundColor: C.bg }, headerTintColor: C.ink, headerShadowVisible: false,
          }}
        />
      </Stack>
    </ThemeProvider>
  );
}
