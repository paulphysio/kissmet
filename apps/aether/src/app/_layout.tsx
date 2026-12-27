import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { loadStore } from "@/lib/store";
import { loadPulls } from "@/lib/pulls";
import { C } from "@/lib/theme";

export default function Layout() {
  useEffect(() => { loadStore(); loadPulls(); }, []);
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: "fade_from_bottom" }}>
        <Stack.Screen
          name="city"
          options={{
            presentation: "modal", animation: "slide_from_bottom", headerShown: true, title: "Birth city",
            headerStyle: { backgroundColor: C.bg }, headerTintColor: C.ink, headerShadowVisible: false,
          }}
        />
      </Stack>
    </>
  );
}
