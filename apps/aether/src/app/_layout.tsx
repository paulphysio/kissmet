import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { loadStore } from "@/lib/store";
import { C } from "@/lib/theme";

export default function Layout() {
  useEffect(() => { loadStore(); }, []);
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
