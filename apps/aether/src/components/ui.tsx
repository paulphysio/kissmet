// Shared pieces: the page frame with its slow aurora, headings, cards, buttons,
// chips, tiles, a fade-in and the Aether orb. Motion uses React Native's Animated
// API and respects the phone's "reduce motion" setting.
import { useEffect, useState, type ReactNode } from "react";
import {
  AccessibilityInfo, Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions,
  type StyleProp, type TextStyle, type ViewStyle,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { Text } from "@/components/text";
import { LinearGradient } from "expo-linear-gradient";
import { A, C, F, FROST, H, label, NEON, NEON_CSS } from "@/lib/theme";

const web = Platform.OS === "web";

export function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setR).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setR);
    return () => sub.remove();
  }, []);
  return r;
}

/** Laptop and tablet widths get two-column layouts. */
export function useWide(min = 960) {
  return useWindowDimensions().width >= min;
}

export const SOFT = Easing.bezier(0.16, 1, 0.3, 1);
export const tick = () => { Haptics.selectionAsync().catch(() => {}); };

/** Rises and fades in. */
export function FadeIn({ delay = 0, children, style, y = 18 }: { delay?: number; children: ReactNode; style?: StyleProp<ViewStyle>; y?: number }) {
  const [v] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: reduced ? 1 : 900, delay: reduced ? 0 : delay, easing: SOFT, useNativeDriver: true }).start();
  }, [v, delay, reduced]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [y, 0] });
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

/** A slow loop from 0 to 1 and back, for drifting and breathing. */
export function useLoop(ms: number) {
  const [v] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v, ms, reduced]);
  return v;
}

/** Three neon lights drifting behind the page (violet, magenta, cyan) over a faint grid. */
function Aurora() {
  const a = useLoop(14000);
  const b = useLoop(19000);
  const c = useLoop(23000);
  const blur = web ? ({ filter: "blur(100px)" } as object) : null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[s.blob, { top: -240, left: -180, backgroundColor: A.violet, opacity: web ? 0.32 : 0.12 }, blur,
        { transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [0, 140] }) }, { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, 70] }) }] }]} />
      <Animated.View style={[s.blob, { top: 160, right: -240, backgroundColor: A.cyan, opacity: web ? 0.18 : 0.08 }, blur,
        { transform: [{ translateX: b.interpolate({ inputRange: [0, 1], outputRange: [0, -120] }) }, { translateY: b.interpolate({ inputRange: [0, 1], outputRange: [0, 100] }) }] }]} />
      <Animated.View style={[s.blob, { top: 620, left: "30%", width: 480, height: 480, backgroundColor: A.pink, opacity: web ? 0.16 : 0.07 }, blur,
        { transform: [{ translateX: c.interpolate({ inputRange: [0, 1], outputRange: [-80, 80] }) }, { translateY: c.interpolate({ inputRange: [0, 1], outputRange: [0, -60] }) }] }]} />
      {web ? <View style={s.grid} /> : null}
    </View>
  );
}

function Chevron() {
  return (
    <Svg width={16} height={16} viewBox="0 0 16 16"><Path d="M10 3 L5 8 L10 13" stroke={C.ink} strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
  );
}

/** A scrolling page with a top bar (back button, title, an optional right-hand item). */
export function Page({ title, back = true, wide, right, children }: { title?: string; back?: boolean; wide?: boolean; right?: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const max = wide ? 1120 : 600;
  return (
    <View style={u.root}>
      <Aurora />
      <ScrollView contentContainerStyle={[u.page, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 64 }]} keyboardShouldPersistTaps="handled">
        <View style={[u.bar, { maxWidth: max }]}>
          {back ? (
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityRole="button" accessibilityLabel="Back" hitSlop={10}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [u.back, (hovered || pressed) && { borderColor: H.lineStrong, backgroundColor: H.glassHi }]}>
              <Chevron />
            </Pressable>
          ) : null}
          {title ? <Text style={u.barTitle} numberOfLines={1}>{title}</Text> : null}
          <View style={{ flex: 1 }} />
          {right}
        </View>
        <View style={[u.inner, { maxWidth: max }]}>{children}</View>
      </ScrollView>
    </View>
  );
}

/** A quiet label with a small gold point. */
export function Tag({ children, style }: { children: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[u.tag, style]}>
      <View style={u.tagDot} />
      <Text style={u.tagText}>{children}</Text>
    </View>
  );
}

export function H1({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[u.h1, style]} accessibilityRole="header">{children}</Text>;
}

/** The italic part of a headline, filled with the neon gradient on the web. */
export function Em({ children }: { children: ReactNode }) {
  return <Text style={[u.em, web && (GRAD_TEXT as TextStyle)]}>{children}</Text>;
}
const GRAD_TEXT = { backgroundImage: NEON_CSS, backgroundClip: "text", WebkitBackgroundClip: "text", color: "transparent", WebkitTextFillColor: "transparent", paddingRight: 6 };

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
    <View style={{ gap: 16 }}>
      {rows.map((r, i) => (
        <View key={`${r.title}-${i}`} style={{ gap: 4 }}>
          <Text style={u.rowTitle}>{r.title}</Text>
          <Text style={u.body}>{r.text}</Text>
        </View>
      ))}
    </View>
  );
}

type PressState = { pressed: boolean; hovered?: boolean };

export function Button({ children, onPress, ghost, disabled, label: a11y }: { children: string; onPress: () => void; ghost?: boolean; disabled?: boolean; label?: string }) {
  return (
    <Pressable
      onPress={() => { tick(); onPress(); }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? children}
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed, hovered }: PressState) => [u.btn, ghost ? u.btnGhost : u.btnNeon, hovered && !disabled && (ghost ? u.ghostHover : u.btnHover), disabled && { opacity: 0.4 }, pressed && { transform: [{ scale: 0.985 }] }]}
    >
      {ghost ? null : <LinearGradient colors={[...NEON]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 14 }]} />}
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
      style={({ hovered }: PressState) => [u.chip, hovered && !on && { borderColor: H.lineStrong }, on && u.chipOn]}
    >
      <Text style={[u.chipText, on && { color: C.onInk }]}>{children}</Text>
    </Pressable>
  );
}

/** A tappable tile: a tracked label, a title, a line, and an arrow that leans in on hover. */
export function Tile({ tag, title, text, onPress, delay, accent }: { tag: string; title: string; text: string; onPress: () => void; delay: number; accent?: boolean }) {
  return (
    <FadeIn delay={delay} style={{ flexGrow: 1 }}>
      <Pressable onPress={() => { tick(); onPress(); }} accessibilityRole="button" accessibilityLabel={title}
        style={({ pressed, hovered }: PressState) => [u.tile, accent && u.tileAccent, (hovered || pressed) && u.tileHover, pressed && { transform: [{ scale: 0.99 }] }]}>
        {({ hovered }: PressState) => (
          <>
            <Text style={[u.tileTag, accent && { color: A.gold }]}>{tag}</Text>
            <Text style={u.tileTitle}>{title}</Text>
            <Text style={u.small}>{text}</Text>
            <View style={[u.tileArrow, hovered && { borderColor: A.gold, transform: [{ translateX: 3 }] }]}>
              <Text style={{ color: hovered ? A.gold : C.ink, fontSize: 14 }}>→</Text>
            </View>
          </>
        )}
      </Pressable>
    </FadeIn>
  );
}

/** The Aether mark: a breathing light with a slow orbit around it. */
export function Orb({ size = 140 }: { size?: number }) {
  const breathe = useLoop(3800);
  const reduced = useReducedMotion();
  const [spin] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 24000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [spin, reduced]);
  const scale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] });
  const opacity = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] });
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  return (
    <View style={{ width: size, height: size }} accessible={false}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity, transform: [{ scale }] }]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          {GLOW.map(([r, o], i) => <Circle key={r} cx={50} cy={50} r={r} fill={i < 10 ? A.violet : i < 18 ? A.pink : "#E9F9FF"} fillOpacity={o * 1.6} />)}
          <Circle cx={50} cy={50} r={29} fill="none" stroke={A.cyan} strokeOpacity={0.5} strokeWidth={0.5} />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={44} fill="none" stroke={A.gold} strokeOpacity={0.45} strokeWidth={0.35} strokeDasharray="0.6 2.4" />
          <Circle cx={50} cy={6} r={1.6} fill={A.cyan} />
        </Svg>
      </Animated.View>
    </View>
  );
}
// Thin layers that each add a little light, so the glow fades smoothly to the edge.
const GLOW: [number, number][] = Array.from({ length: 24 }, (_, i) => [40 - i * 1.55, 0.01 + 0.0014 * i * i / 4] as [number, number]);

const s = StyleSheet.create({
  blob: { position: "absolute", width: 560, height: 560, borderRadius: 280 },
  // A faint 56px grid that fades out towards the bottom of the screen.
  grid: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    backgroundImage: "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
    backgroundSize: "56px 56px",
    maskImage: "linear-gradient(to bottom, black 0%, transparent 75%)",
    WebkitMaskImage: "linear-gradient(to bottom, black 0%, transparent 75%)",
  } as ViewStyle,
});

const lift = FROST;

export const u = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, overflow: "hidden" },
  page: { paddingHorizontal: 20, alignItems: "center" },
  inner: { width: "100%", gap: 16 },
  bar: { width: "100%", flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 22, minHeight: 44 },
  back: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", borderColor: H.line, borderWidth: 1, backgroundColor: H.glass },
  barTitle: { ...label, color: C.mute, flexShrink: 1 },
  tag: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, borderColor: H.line, borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: H.glass },
  tagDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: A.cyan, boxShadow: `0 0 8px ${A.cyan}` } as ViewStyle,
  tagText: { ...label, fontSize: 9.5, color: C.body },
  h1: { color: C.ink, fontFamily: F.serif, fontSize: 44, fontWeight: "400", letterSpacing: -0.6, lineHeight: 47 },
  em: { fontFamily: F.serif, fontStyle: "italic", color: A.goldHi, fontWeight: "400" },
  card: { backgroundColor: H.glass, borderColor: H.line, borderWidth: 1, borderRadius: 22, padding: 20, gap: 14, ...lift },
  cardDark: { backgroundColor: C.ink, borderColor: C.ink },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 10 },
  cardTitle: { ...label, color: C.mute, flexShrink: 1 },
  cardRight: { color: C.ink, fontSize: 22, fontWeight: "500", fontFamily: F.mono },
  rowTitle: { color: C.ink, fontSize: 14.5, fontWeight: "600" },
  body: { color: C.body, fontSize: 15, lineHeight: 23 },
  small: { color: C.mute, fontSize: 13, lineHeight: 20 },
  btn: { height: 52, borderRadius: 14, paddingHorizontal: 20, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  btnNeon: { boxShadow: "0 10px 34px -10px rgba(168,85,247,0.75), inset 0 1px 0 rgba(255,255,255,0.3)" } as ViewStyle,
  btnHover: { opacity: 0.92 },
  btnGhost: { backgroundColor: H.glass, borderColor: H.line, borderWidth: 1, ...FROST },
  ghostHover: { borderColor: H.lineStrong, backgroundColor: H.glassHi },
  btnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600", letterSpacing: 0.1 },
  chip: { borderColor: H.line, borderWidth: 1, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14, backgroundColor: H.glass },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink, boxShadow: `0 0 18px -4px ${A.violet}` } as ViewStyle,
  chipText: { color: C.body, fontSize: 13, fontWeight: "500" },
  tile: { borderColor: H.line, borderWidth: 1, borderRadius: 22, padding: 22, paddingRight: 64, gap: 8, backgroundColor: H.glass, ...lift },
  tileAccent: { borderColor: "rgba(167,139,250,0.45)", backgroundColor: "rgba(124,92,255,0.08)", boxShadow: "0 0 40px -16px rgba(168,85,247,0.7), inset 0 1px 0 rgba(255,255,255,0.1)" } as ViewStyle,
  tileHover: { borderColor: H.lineStrong, backgroundColor: H.glassHi },
  tileTag: { ...label, fontSize: 9.5, color: C.mute },
  tileTitle: { color: C.ink, fontFamily: F.serif, fontSize: 27, fontWeight: "400", letterSpacing: -0.2, lineHeight: 31 },
  tileArrow: { position: "absolute", right: 18, top: 18, width: 34, height: 34, borderRadius: 17, borderColor: H.line, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
