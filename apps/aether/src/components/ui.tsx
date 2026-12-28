// Shared pieces in Aether's instrument style: the page frame (top bar, ruler,
// live UTC clock), headings, panels with corner marks, buttons, chips, tiles,
// a fade-in and the orb. Motion uses React Native's Animated API and respects
// the phone's "reduce motion" setting.
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo, Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions,
  type StyleProp, type TextStyle, type ViewStyle,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { Text } from "@/components/text";
import { A, C, F, FROST, H, label, RADIUS } from "@/lib/theme";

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

/** Registration marks at the four corners of a panel. */
export function Corners({ color = H.lineStrong, size = 9 }: { color?: string; size?: number }) {
  const at = (pos: ViewStyle, sides: ViewStyle) => <View pointerEvents="none" style={[{ position: "absolute", width: size, height: size, borderColor: color }, pos, sides]} />;
  return (
    <>
      {at({ top: -1, left: -1 }, { borderTopWidth: 1, borderLeftWidth: 1 })}
      {at({ top: -1, right: -1 }, { borderTopWidth: 1, borderRightWidth: 1 })}
      {at({ bottom: -1, left: -1 }, { borderBottomWidth: 1, borderLeftWidth: 1 })}
      {at({ bottom: -1, right: -1 }, { borderBottomWidth: 1, borderRightWidth: 1 })}
    </>
  );
}

/** A hairline ruler with fine ticks, like the edge of a sextant scale. */
export function Ruler({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ width: "100%", height: 7, justifyContent: "flex-end" }, style]} accessible={false}>
      {web ? <View style={s.ticks} /> : null}
      <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: H.lineStrong }} />
    </View>
  );
}

/** The time in UTC, ticking. */
function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  return <Text style={[u.barTitle, { color: C.faint }]}>{now.toISOString().slice(11, 19)} UTC</Text>;
}

function Chevron() {
  return (
    <Svg width={14} height={14} viewBox="0 0 16 16"><Path d="M10 3 L5 8 L10 13" stroke={C.ink} strokeWidth={1.3} fill="none" strokeLinecap="square" /></Svg>
  );
}

/** A scrolling page with a top bar (back button, title, an optional right-hand item) and a ruler. */
export function Page({ title, back = true, wide, right, children, resetKey }: { title?: string; back?: boolean; wide?: boolean; right?: ReactNode; children: ReactNode; resetKey?: string }) {
  const insets = useSafeAreaInsets();
  const scroller = useRef<{ scrollTo: (o: { y: number; animated: boolean }) => void } | null>(null);
  // A new step in a flow starts at the top.
  useEffect(() => { scroller.current?.scrollTo({ y: 0, animated: false }); }, [resetKey]);
  const isWide = useWide();
  const max = wide ? 1120 : 600;
  return (
    <View style={u.root}>
      <ScrollView ref={scroller as never} contentContainerStyle={[u.page, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 64 }]} keyboardShouldPersistTaps="handled">
        <View style={[u.bar, { maxWidth: max }]}>
          {back ? (
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityRole="button" accessibilityLabel="Back" hitSlop={10}
              style={({ pressed, hovered }: PressState) => [u.back, (hovered || pressed) && { borderColor: H.lineStrong, backgroundColor: H.glassHi }]}>
              <Chevron />
            </Pressable>
          ) : null}
          {title ? <Text style={u.barTitle} numberOfLines={1}>{title}</Text> : null}
          <View style={{ flex: 1 }} />
          {right ?? (isWide ? <Clock /> : null)}
        </View>
        <Ruler style={{ maxWidth: max, marginBottom: 26 }} />
        <View style={[u.inner, { maxWidth: max }]}>{children}</View>
      </ScrollView>
    </View>
  );
}

/** A quiet label with a small vermilion point. */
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

/** The italic, vermilion part of a headline. */
export function Em({ children }: { children: ReactNode }) {
  return <Text style={u.em}>{children}</Text>;
}

export function Card({ title, right, children, dark, delay = 0 }: { title?: string; right?: string; children: ReactNode; dark?: boolean; delay?: number }) {
  return (
    <FadeIn delay={delay}>
      <View style={[u.card, dark && u.cardDark]}>
        {dark ? null : <Corners />}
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
      style={({ pressed, hovered }: PressState) => [u.btn, ghost && u.btnGhost, hovered && !disabled && (ghost ? u.ghostHover : u.btnHover), disabled && { opacity: 0.4 }, pressed && { transform: [{ scale: 0.985 }] }]}
    >
      {({ hovered }: PressState) => (
        <>
          <Text style={[u.btnText, ghost && { color: C.ink }]}>{children}</Text>
          {ghost ? null : <Text style={[u.btnText, { marginLeft: 10, transform: [{ translateX: hovered ? 4 : 0 }] }]}>→</Text>}
        </>
      )}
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

/** A tappable plate: a readout label, a title, a line; on hover a vermilion rule draws across the bottom. */
export function Tile({ tag, title, text, onPress, delay, accent }: { tag: string; title: string; text: string; onPress: () => void; delay: number; accent?: boolean }) {
  const [hover] = useState(() => new Animated.Value(0));
  const to = (v: number) => Animated.timing(hover, { toValue: v, duration: 420, easing: SOFT, useNativeDriver: true }).start();
  return (
    <FadeIn delay={delay} style={{ flexGrow: 1 }}>
      <Pressable onPress={() => { tick(); onPress(); }} accessibilityRole="button" accessibilityLabel={title}
        onHoverIn={() => to(1)} onHoverOut={() => to(0)} onPressIn={() => to(1)} onPressOut={() => to(0)}
        style={({ pressed }: PressState) => [u.tile, accent && u.tileAccent, pressed && { transform: [{ scale: 0.995 }] }]}>
        <Corners color={accent ? A.gold : H.lineStrong} />
        <Text style={[u.tileTag, accent && { color: A.gold }]}>{tag}</Text>
        <Text style={u.tileTitle}>{title}</Text>
        <Text style={u.small}>{text}</Text>
        <Animated.Text style={[u.tileArrow, { opacity: hover.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }), transform: [{ translateX: hover.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) }, { translateY: hover.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }] }]}>↗</Animated.Text>
        <Animated.View pointerEvents="none" style={[u.tileRule, { transform: [{ scaleX: hover }] }]} />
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
          {GLOW.map(([r, o]) => <Circle key={r} cx={50} cy={50} r={r} fill="#F2EEE6" fillOpacity={o} />)}
          <Circle cx={50} cy={50} r={29} fill="none" stroke="#F2EEE6" strokeOpacity={0.45} strokeWidth={0.5} />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={44} fill="none" stroke={C.ink} strokeOpacity={0.3} strokeWidth={0.35} strokeDasharray="0.6 2.4" />
          <Circle cx={50} cy={6} r={1.4} fill={A.gold} />
        </Svg>
      </Animated.View>
    </View>
  );
}
// Thin layers that each add a little light, so the glow fades smoothly to the edge.
const GLOW: [number, number][] = Array.from({ length: 24 }, (_, i) => [40 - i * 1.55, 0.01 + 0.0014 * i * i / 4] as [number, number]);

const s = StyleSheet.create({
  ticks: {
    position: "absolute", left: 0, right: 0, bottom: 0, height: 5,
    backgroundImage: "repeating-linear-gradient(90deg, rgba(236,234,228,0.28) 0 1px, transparent 1px 8px)",
  } as ViewStyle,
});

export const u = StyleSheet.create({
  root: { flex: 1, backgroundColor: web ? "transparent" : C.bg, overflow: "hidden" },
  page: { paddingHorizontal: 20, alignItems: "center" },
  inner: { width: "100%", gap: 16 },
  bar: { width: "100%", flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 10, minHeight: 44 },
  back: { width: 36, height: 36, borderRadius: RADIUS, alignItems: "center", justifyContent: "center", borderColor: H.line, borderWidth: 1, backgroundColor: H.glass },
  barTitle: { ...label, color: C.mute, flexShrink: 1 },
  tag: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, borderColor: H.line, borderWidth: 1, borderRadius: RADIUS, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: H.glass },
  tagDot: { width: 5, height: 5, backgroundColor: A.gold },
  tagText: { ...label, fontSize: 9.5, color: C.body },
  h1: { color: C.ink, fontFamily: F.serif, fontSize: 46, fontWeight: "400", letterSpacing: -0.8, lineHeight: 48 },
  em: { fontFamily: F.serif, fontStyle: "italic", color: A.gold, fontWeight: "400" },
  card: { backgroundColor: H.glass, borderColor: H.line, borderWidth: 1, borderRadius: RADIUS, padding: 20, gap: 14, ...FROST },
  cardDark: { backgroundColor: C.ink, borderColor: C.ink },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 10 },
  cardTitle: { ...label, color: C.mute, flexShrink: 1 },
  cardRight: { color: C.ink, fontSize: 22, fontWeight: "500", fontFamily: F.mono },
  rowTitle: { color: C.ink, fontSize: 14.5, fontWeight: "600" },
  body: { color: C.body, fontSize: 15, lineHeight: 23 },
  small: { color: C.mute, fontSize: 13, lineHeight: 20 },
  btn: { flexDirection: "row", backgroundColor: C.ink, height: 52, borderRadius: RADIUS, paddingHorizontal: 20, alignItems: "center", justifyContent: "center" },
  btnHover: { backgroundColor: "#FFFFFF" },
  btnGhost: { backgroundColor: H.glass, borderColor: H.line, borderWidth: 1 },
  ghostHover: { borderColor: H.lineStrong, backgroundColor: H.glassHi },
  btnText: { color: C.onInk, fontSize: 14.5, fontWeight: "600", letterSpacing: 0.2 },
  chip: { borderColor: H.line, borderWidth: 1, borderRadius: RADIUS, paddingVertical: 8, paddingHorizontal: 13, backgroundColor: H.glass },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { color: C.body, fontSize: 13, fontWeight: "500" },
  tile: { borderColor: H.line, borderWidth: 1, borderRadius: RADIUS, padding: 22, paddingRight: 60, gap: 8, backgroundColor: H.glass, overflow: "visible", ...FROST },
  tileAccent: { borderColor: "rgba(229,83,61,0.35)" },
  tileTag: { ...label, fontSize: 9.5, color: C.mute },
  tileTitle: { color: C.ink, fontFamily: F.serif, fontSize: 28, fontWeight: "400", letterSpacing: -0.3, lineHeight: 31 },
  tileArrow: { position: "absolute", right: 20, top: 16, color: C.ink, fontSize: 18 },
  tileRule: { position: "absolute", left: 0, right: 0, bottom: -1, height: 1, backgroundColor: A.gold, transformOrigin: "left" } as ViewStyle,
});
