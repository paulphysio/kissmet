import { useEffect } from "react";
import { Platform, View } from "react-native";
import { DarkTheme, Stack, ThemeProvider, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { loadStore } from "@/lib/store";
import { loadPulls } from "@/lib/pulls";
import { C } from "@/lib/theme";
import { Sky } from "@/three/Sky";

// The pages are see-through so the star field shows behind them.
const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: "transparent", card: C.bg, text: C.ink, border: "transparent", primary: C.ink } };

export default function Layout() {
  useEffect(() => { loadStore(); loadPulls(); }, []);
  // /embed is a bare 3D scene that the app shows inside a web view.
  const embed = usePathname() === "/embed";
  return (
    <ThemeProvider value={theme}>
      <View style={{ flex: 1, backgroundColor: embed ? "transparent" : C.bg }}>
        <StatusBar style="light" />
        {embed ? null : <Sky />}
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "transparent" }, animation: Platform.OS === "web" ? "fade_from_bottom" : "fade" }}>
          <Stack.Screen
            name="city"
            options={{
              presentation: "modal", animation: "slide_from_bottom", headerShown: true, title: "Birth city",
              headerStyle: { backgroundColor: C.bg }, headerTintColor: C.ink, headerShadowVisible: false,
              contentStyle: { backgroundColor: C.bg },
            }}
          />
        </Stack>
      </View>
    </ThemeProvider>
  );
}
