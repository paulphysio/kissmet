// Shared pieces: the page frame, cards, buttons, chips, a fade-in and the
// breathing orb. Motion uses React Native's Animated API and respects the
// phone's "reduce motion" setting.
import { useEffect, useState, type ReactNode } from "react";
import {
  AccessibilityInfo, Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View,
  type StyleProp, type TextStyle, type ViewStyle,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { C, label, tint } from "@/lib/theme";

export function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setR).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setR);
    return () => sub.remove();
  }, []);
  return r;
}

const SOFT = Easing.bezier(0.2, 0.8, 0.2, 1);
export const tick = () => { Haptics.selectionAsync().catch(() => {}); };

export function FadeIn({ delay = 0, children, style }: { delay?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const [v] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: reduced ? 1 : 620, delay: reduced ? 0 : delay, easing: SOFT, useNativeDriver: true }).start();
  }, [v, delay, reduced]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

// 24 thin layers, each adding a little light, so the glow fades smoothly to the edge.
const GLOW: [number, number][] = Array.from({ length: 24 }, (_, i) => [48 - i * 1.9, 0.012 + 0.0016 * i * i / 4] as [number, number]);

/** A glowing orb that slowly breathes: the Aether mark. */
export function Orb({ size = 140 }: { size?: number }) {
  const [v] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 3400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 3400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v, reduced]);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] });
  const opacity = v.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] });
  return (
    <Animated.View style={{ width: size, height: size, opacity, transform: [{ scale }] }} accessible={false}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* Stacked soft discs make the glow; gradients are unreliable on the web. */}
        {GLOW.map(([r, o]) => <Circle key={r} cx={50} cy={50} r={r} fill="#f4f4f2" fillOpacity={o} />)}
        <Circle cx={50} cy={50} r={30} fill="none" stroke="#f4f4f2" strokeOpacity={0.5} strokeWidth={0.6} />
        <Circle cx={50} cy={50} r={44} fill="none" stroke="#f4f4f2" strokeOpacity={0.22} strokeWidth={0.4} />
      </Svg>
    </Animated.View>
  );
}

/** A scrolling page with a top bar (back button and title). */
export function Page({ title, back = true, children }: { title?: string; back?: boolean; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={u.root}>
      <ScrollView contentContainerStyle={[u.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 56 }]} keyboardShouldPersistTaps="handled">
        <View style={u.bar}>
          {back ? (
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={u.back} accessibilityRole="button" accessibilityLabel="Back" hitSlop={10}>
              <Text style={u.backText}>‹</Text>
            </Pressable>
          ) : <View style={u.back} />}
          {title ? <Text style={u.barTitle}>{title}</Text> : null}
          <View style={u.back} />
        </View>
        <View style={u.inner}>{children}</View>
      </ScrollView>
    </View>
  );
}

export function Tag({ children }: { children: string }) {
  return <View style={u.tag}><Text style={u.tagText}>{children}</Text></View>;
}

export function H1({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[u.h1, style]} accessibilityRole="header">{children}</Text>;
}

export function Card({ title, right, children, dark, delay = 0 }: { title?: string; right?: string; children: ReactNode; dark?: boolean; delay?: number }) {
  return (
    <FadeIn delay={delay}>
      <View style={[u.card, dark && u.cardDark]}>
        {title ? (
          <View style={u.cardHead}>
            <Text style={[u.cardTitle, dark && { color: C.onInk }]}>{title}</Text>
            {right ? <Text style={[u.cardRight, dark && { color: C.onInk }]}>{right}</Text> : null}
          </View>
        ) : null}
        {children}
      </View>
    </FadeIn>
  );
}

export function Rows({ rows }: { rows: { title: string; text: string }[] }) {
  return (
    <View style={{ gap: 14 }}>
      {rows.map((r, i) => (
        <View key={`${r.title}-${i}`} style={{ gap: 4 }}>
          <Text style={u.rowTitle}>{r.title}</Text>
          <Text style={u.body}>{r.text}</Text>
        </View>
      ))}
    </View>
  );
}

export function Button({ children, onPress, ghost, disabled, label: a11y }: { children: string; onPress: () => void; ghost?: boolean; disabled?: boolean; label?: string }) {
  return (
    <Pressable
      onPress={() => { tick(); onPress(); }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? children}
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed }) => [u.btn, ghost && u.btnGhost, disabled && { opacity: 0.4 }, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      <Text style={[u.btnText, ghost && { color: C.ink }]}>{children}</Text>
    </Pressable>
  );
}

export function Chip({ children, on, onPress }: { children: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => { tick(); onPress(); }}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      aria-selected={on}
      style={[u.chip, on && u.chipOn]}
    >
      <Text style={[u.chipText, on && { color: C.onInk }]}>{children}</Text>
    </Pressable>
  );
}

/** A big tappable tile on the home screen. */
export function Tile({ tag, title, text, onPress, delay }: { tag: string; title: string; text: string; onPress: () => void; delay: number }) {
  return (
    <FadeIn delay={delay}>
      <Pressable onPress={() => { tick(); onPress(); }} accessibilityRole="button" accessibilityLabel={title}
        style={({ pressed }) => [u.tile, pressed && { backgroundColor: tint(C.ink, 0.06) }]}>
        <Text style={u.tileTag}>{tag}</Text>
        <Text style={u.tileTitle}>{title}</Text>
        <Text style={u.small}>{text}</Text>
        <Text style={u.tileArrow}>→</Text>
      </Pressable>
    </FadeIn>
  );
}

export const u = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 18, alignItems: "center" },
  inner: { width: "100%", maxWidth: 560, gap: 14 },
  bar: { width: "100%", maxWidth: 560, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14, borderBottomColor: C.edge, borderBottomWidth: 1, paddingBottom: 10 },
  back: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 30, lineHeight: 32 },
  barTitle: { ...label, color: C.mute },
  tag: { alignSelf: "flex-start", backgroundColor: C.ink, paddingHorizontal: 10, paddingVertical: 5 },
  tagText: { ...label, fontSize: 10, color: C.onInk },
  h1: { color: C.ink, fontSize: 34, fontWeight: "800", letterSpacing: -0.8, lineHeight: 38 },
  card: { backgroundColor: C.card, borderColor: C.edge, borderWidth: 1, padding: 18, gap: 12 },
  cardDark: { backgroundColor: C.ink, borderColor: C.ink },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 10 },
  cardTitle: { ...label, color: C.ink, flexShrink: 1 },
  cardRight: { color: C.ink, fontSize: 22, fontWeight: "800" },
  rowTitle: { color: C.ink, fontSize: 14, fontWeight: "700" },
  body: { color: "#d6d6d2", fontSize: 15, lineHeight: 22 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19 },
  btn: { backgroundColor: C.ink, paddingVertical: 15, paddingHorizontal: 18, alignItems: "center" },
  btnGhost: { backgroundColor: "transparent", borderColor: C.ink, borderWidth: 1 },
  btnText: { color: C.onInk, fontSize: 15, fontWeight: "800", letterSpacing: 0.4 },
  chip: { borderColor: C.edge, borderWidth: 1, paddingVertical: 9, paddingHorizontal: 13 },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { color: C.ink, fontSize: 13, fontWeight: "700" },
  tile: { borderColor: C.edge, borderWidth: 1, padding: 18, gap: 6, backgroundColor: C.card },
  tileTag: { ...label, fontSize: 10, color: C.mute },
  tileTitle: { color: C.ink, fontSize: 21, fontWeight: "800", letterSpacing: -0.3 },
  tileArrow: { color: C.ink, fontSize: 20, position: "absolute", right: 18, top: 16 },
});
