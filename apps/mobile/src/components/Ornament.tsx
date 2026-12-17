// Antique gold ornaments: the blurred floral inlay behind every screen, a crisp
// rosette for loaders, and a small divider for section breaks. The inlay image
// is drawn and blurred by scripts/make-inlay.mjs (original art).
import { useEffect, useState } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from "react-native-svg";
import { useReducedMotion } from "@/components/motion";
import { C } from "@/lib/theme";

const ring = (n: number) => Array.from({ length: n }, (_, i) => (360 / n) * i);

/** A layered floral rosette. Strokes only, so it reads as inlay, not decoration. */
export function Rosette({ size = 320, opacity = 0.16 }: { size?: number; opacity?: number }) {
  const c = 100;
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" opacity={opacity}>
      <G stroke={C.rose} fill="none" strokeWidth={0.6}>
        <Circle cx={c} cy={c} r={96} />
        <Circle cx={c} cy={c} r={92} strokeDasharray="1 3" />
        {ring(16).map((a) => (
          <Ellipse key={`o${a}`} cx={c} cy={c - 62} rx={11} ry={28} transform={`rotate(${a} ${c} ${c})`} />
        ))}
        {ring(8).map((a) => (
          <Path key={`l${a}`} d={`M${c} ${c - 30} C ${c + 14} ${c - 48}, ${c + 6} ${c - 70}, ${c} ${c - 84} C ${c - 6} ${c - 70}, ${c - 14} ${c - 48}, ${c} ${c - 30} Z`} transform={`rotate(${a + 22.5} ${c} ${c})`} />
        ))}
        <Circle cx={c} cy={c} r={30} />
        {ring(12).map((a) => (
          <Ellipse key={`i${a}`} cx={c} cy={c - 17} rx={5} ry={12} transform={`rotate(${a} ${c} ${c})`} />
        ))}
        <Circle cx={c} cy={c} r={5} />
      </G>
    </Svg>
  );
}

const FLORAL = require("../../assets/images/inlay-floral.png");

/** Full-screen backdrop: an emerald glow at the top and an oxblood one low in
 *  the corner, a big blurred floral medallion turning slowly at the top, and a
 *  smaller one counter-turning in the corner. */
export function Inlay({ top = -70, size = 460 }: { top?: number; size?: number }) {
  const [spin] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 180000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [spin, reduced]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const rotateBack = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-360deg"] });
  const small = Math.round(size * 0.72);
  return (
    <View style={[StyleSheet.absoluteFill, s.clip]} pointerEvents="none">
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <RadialGradient id="haze" cx="50%" cy="18%" rx="75%" ry="45%">
            <Stop offset="0" stopColor={C.emerald} stopOpacity={0.75} />
            <Stop offset="1" stopColor={C.bg} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="ember" cx="100%" cy="100%" rx="85%" ry="50%">
            <Stop offset="0" stopColor={C.garnet} stopOpacity={0.32} />
            <Stop offset="1" stopColor={C.bg} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="50%" cy="18%" r="80%" fill="url(#haze)" />
        <Circle cx="100%" cy="100%" r="80%" fill="url(#ember)" />
      </Svg>
      <Animated.View style={[s.rosette, { top, transform: [{ rotate }] }]}>
        <Image source={FLORAL} style={{ width: size, height: size, opacity: 0.38 }} fadeDuration={0} />
      </Animated.View>
      <Animated.View style={[s.corner, { right: -small * 0.38, bottom: -small * 0.32, transform: [{ rotate: rotateBack }] }]}>
        <Image source={FLORAL} style={{ width: small, height: small, opacity: 0.17 }} fadeDuration={0} />
      </Animated.View>
    </View>
  );
}

const GRAIN = require("../../assets/images/grain.png");

/** Film grain over the whole app (scripts/make-grain.mjs). Never takes taps. */
export function Grain({ opacity = 0.8 }: { opacity?: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, s.clip]} pointerEvents="none">
      <Image source={GRAIN} resizeMode="repeat" style={[StyleSheet.absoluteFill, s.fill, { opacity }]} fadeDuration={0} />
    </View>
  );
}

/** ── ✦ ── */
export function Divider({ style, glyph = "✦" }: { style?: StyleProp<ViewStyle>; glyph?: string }) {
  return (
    <View style={[s.div, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={s.line} />
      <Text style={s.glyph}>{glyph}</Text>
      <View style={s.line} />
    </View>
  );
}

const s = StyleSheet.create({
  clip: { overflow: "hidden" },
  fill: { width: "100%", height: "100%" },
  rosette: { position: "absolute", alignSelf: "center" },
  corner: { position: "absolute" },
  div: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 6 },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: C.rose, opacity: 0.5 },
  glyph: { color: C.rose, fontSize: 12 },
});
