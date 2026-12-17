// Motion toolkit built on React Native's Animated API (runs on the native
// thread, works in Expo Go). Animated values live in state, never refs.
import { useEffect, useState, type ReactNode } from "react";
import {
  AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text,
  useWindowDimensions, View, type StyleProp, type ViewStyle,
} from "react-native";
import * as Haptics from "expo-haptics";
import { sfx, setSoundOn, useSoundOn } from "@/lib/sound";
import { C, F } from "@/lib/theme";

/** True when the user asked the OS for less motion. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

/**
 * Runs `fn` once the current frame has painted and `delay` ms have passed,
 * so heavy work never blocks an entrance animation. Returns a cancel function.
 */
export function afterPaint(fn: () => void, delay = 0): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const frame = requestAnimationFrame(() => { timer = setTimeout(fn, delay); });
  return () => { cancelAnimationFrame(frame); if (timer) clearTimeout(timer); };
}

export const tap = () => { sfx("tap"); Haptics.selectionAsync().catch(() => {}); };
export const thud = () => { sfx("select"); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); };
export const success = () => { sfx("chime"); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };

/** Fades and rises its children in, after `delay` ms. */
export function FadeIn({ delay = 0, from = 16, children, style }: {
  delay?: number; from?: number; children: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const [v] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1, duration: reduced ? 1 : 520, delay: reduced ? 0 : delay,
      easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
  }, [v, delay, reduced]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

/** A button that sinks slightly when pressed, with a haptic tick. */
export function PressableScale({ onPress, children, style, disabled, selected, haptic = true, accessibilityLabel }: {
  onPress: () => void; children: ReactNode; style?: StyleProp<ViewStyle>;
  disabled?: boolean; selected?: boolean; haptic?: boolean; accessibilityLabel?: string;
}) {
  const [scale] = useState(() => new Animated.Value(1));
  const to = (v: number) => Animated.spring(scale, { toValue: v, speed: 40, bounciness: 6, useNativeDriver: true }).start();
  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: Boolean(disabled), selected }}
      aria-selected={selected}
      onPressIn={() => to(0.96)}
      onPressOut={() => to(1)}
      onPress={() => { if (haptic) tap(); onPress(); }}
    >
      <Animated.View style={[style, { transform: [{ scale }] }, disabled && { opacity: 0.5 }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Shared shimmer clock so every skeleton block pulses in sync. */
function useShimmer() {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 750, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 750, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.8] });
}

export function SkeletonBlock({ w = "100%", h = 14, r = 7, style }: {
  w?: number | `${number}%`; h?: number; r?: number; style?: StyleProp<ViewStyle>;
}) {
  const opacity = useShimmer();
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: C.cardEdge, opacity }, style]} />;
}

/** A skeleton card shaped like a result section. */
export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <View style={sk.card}>
      <View style={sk.head}><SkeletonBlock w="45%" h={18} /><SkeletonBlock w={36} h={18} /></View>
      {Array.from({ length: lines }, (_, i) => <SkeletonBlock key={i} w={i === lines - 1 ? "60%" : "100%"} />)}
    </View>
  );
}

/** Counts a number up from 0 when it mounts. */
export function CountUp({ to, duration = 1400, delay = 0, style }: {
  to: number; duration?: number; delay?: number; style?: StyleProp<import("react-native").TextStyle>;
}) {
  const [shown, setShown] = useState(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const v = new Animated.Value(0);
    const id = v.addListener(({ value }) => setShown(Math.round(value)));
    Animated.timing(v, { toValue: to, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => v.removeListener(id);
  }, [to, duration, delay, reduced]);
  return <Text style={style}>{reduced ? to : shown}</Text>;
}

/** A bar that fills to `pct` percent. */
export function GrowBar({ pct, delay = 0, color = C.rose }: { pct: number; delay?: number; color?: string }) {
  const [v] = useState(() => new Animated.Value(0));
  const [w, setW] = useState(0);
  useEffect(() => {
    Animated.timing(v, { toValue: pct / 100, duration: 900, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, pct, delay]);
  // scaleX from the left edge: shift by half the width as it scales.
  const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [-w / 2, 0] });
  return (
    <View style={sk.track} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Animated.View style={[sk.fill, { backgroundColor: color, transform: [{ translateX }, { scaleX: v }] }]} />
    </View>
  );
}

// Deterministic pseudo-random so stars sit in the same place every launch.
function seeded(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function Star({ x, y, size, delay, period }: { x: number; y: number; size: number; delay: number; period: number }) {
  const [v] = useState(() => new Animated.Value(0.2));
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(v, { toValue: 1, duration: period, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0.2, duration: period, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v, delay, period]);
  return <Animated.View style={{ position: "absolute", left: x, top: y, width: size, height: size, borderRadius: size, backgroundColor: C.ink, opacity: v }} />;
}

/** Twinkling night sky behind a screen. Static when reduced motion is on. */
export function Starfield({ count = 46 }: { count?: number }) {
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [stars] = useState(() => {
    const r = seeded(7);
    return Array.from({ length: count }, () => ({
      fx: r(), fy: r(), size: r() < 0.85 ? 1.5 : 2.5, delay: Math.floor(r() * 3000), period: 1400 + Math.floor(r() * 2200),
    }));
  });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {stars.map((s, i) =>
        reduced ? (
          <View key={i} style={{ position: "absolute", left: s.fx * width, top: s.fy * height, width: s.size, height: s.size, borderRadius: s.size, backgroundColor: C.ink, opacity: 0.5 }} />
        ) : (
          <Star key={i} x={s.fx * width} y={s.fy * height} size={s.size} delay={s.delay} period={s.period} />
        ),
      )}
    </View>
  );
}

/** A slow gold glint that sweeps across a button every few seconds. Parent needs overflow hidden. */
export function Shine({ every = 4200 }: { every?: number }) {
  const [v] = useState(() => new Animated.Value(0));
  const [w, setW] = useState(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced || !w) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(every),
      Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v, w, every, reduced]);
  const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [-60, w + 60] });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Animated.View style={[sk.glint, { transform: [{ translateX }, { rotate: "18deg" }] }]} />
    </View>
  );
}

/** Sound on/off. Lives in the top bar of each screen. */
export function SoundToggle({ style }: { style?: StyleProp<ViewStyle> }) {
  const on = useSoundOn();
  return (
    <PressableScale onPress={() => setSoundOn(!on)} style={style} haptic={false} accessibilityLabel={on ? "Mute sounds" : "Turn sounds on"}>
      <Text style={[sk.note, !on && sk.noteOff]}>{on ? "♪" : "♪̸"}</Text>
    </PressableScale>
  );
}

const sk = StyleSheet.create({
  glint: { position: "absolute", top: -30, bottom: -30, width: 34, backgroundColor: "rgba(255,248,225,0.35)" },
  note: { color: C.gold, fontSize: 20, fontFamily: F.display },
  noteOff: { color: C.mute, opacity: 0.6 },
  card: { backgroundColor: C.card, borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  head: { flexDirection: "row", justifyContent: "space-between", marginBottom: 2 },
  track: { height: 8, borderRadius: 4, backgroundColor: C.bg, overflow: "hidden" },
  fill: { height: 8, width: "100%", borderRadius: 4 },
});
