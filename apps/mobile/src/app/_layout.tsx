import { useEffect, useRef, type ReactNode } from "react";
import { Platform, View } from "react-native";
import { ScreenIn } from "@/components/motion";
import { Grain } from "@/components/Ornament";
import { Stack, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { Cinzel_600SemiBold, Cinzel_700Bold } from "@expo-google-fonts/cinzel";
import { CormorantGaramond_500Medium_Italic } from "@expo-google-fonts/cormorant-garamond";
import { loadProfiles } from "@/lib/profiles";
import { refreshDaily } from "@/lib/notify";
import { renewPasses } from "@/lib/premium";
import { sfx, startSound } from "@/lib/sound";
import { C, F } from "@/lib/theme";

loadProfiles();
refreshDaily();
renewPasses();

// The web stack has no page animation of its own, so each page rises in.
const webScreen = Platform.OS === "web" ? ({ children }: { children: ReactNode }) => <ScreenIn>{children}</ScreenIn> : undefined;

/** A soft swish whenever the page changes (not on the first page). */
function usePageSound() {
  const path = usePathname();
  const last = useRef(path);
  useEffect(() => {
    if (last.current !== path) sfx("whoosh");
    last.current = path;
  }, [path]);
}

export default function RootLayout() {
  const [loaded, error] = useFonts({ Cinzel_600SemiBold, Cinzel_700Bold, CormorantGaramond_500Medium_Italic });
  const fontsReady = loaded || Boolean(error);
  usePageSound();
  useEffect(() => { if (fontsReady) startSound(); }, [fontsReady]);
  // A blank noir frame while fonts load; on error, fall through to system fonts.
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenLayout={webScreen}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: C.bg },
          animation: "fade_from_bottom",
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="me" />
        <Stack.Screen name="today" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="system" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="people" />
        <Stack.Screen name="quiz" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="result" options={{ animation: "fade" }} />
        <Stack.Screen name="compare" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="synastry" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="report" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="share" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="chat" />
        <Stack.Screen name="join" />
        <Stack.Screen name="cycle" />
        <Stack.Screen name="meet" />
        <Stack.Screen name="premium" />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="face" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="palm" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="tarot" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="ask" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen
          name="city"
          options={{
            presentation: "modal",
            animation: "slide_from_bottom",
            headerShown: true,
            title: "Birth city",
            headerStyle: { backgroundColor: C.bg },
            headerTintColor: C.ink,
            headerTitleStyle: { fontFamily: F.display },
            headerShadowVisible: false,
          }}
        />
      </Stack>
      <Grain />
    </>
  );
}
