// A drawn open right palm. The chosen line traces itself in gold; "all" draws
// every line one after another. Pure SVG, so it stays sharp at any size.
import { useEffect, useState } from "react";
import { Animated, Easing } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { useReducedMotion } from "@/components/motion";
import type { PalmLineKey } from "@/lib/palm";
import { C, tint } from "@/lib/theme";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const HAND =
  "M60 252 C55 218 46 196 41 178 L16 124 Q9 110 22 104 L50 124 " + // wrist, thumb
  "L54 42 Q66 24 78 42 L80 108 " +   // index
  "L82 30 Q93 12 104 30 L106 106 " + // middle
  "L108 40 Q119 24 130 40 L131 110 " + // ring
  "L134 64 Q144 50 154 64 L156 120 " + // little finger
  "C163 162 160 212 150 252 Z";

export const LINE_PATHS: Record<PalmLineKey, string> = {
  heart: "M156 130 C132 124 102 117 70 108",
  head: "M50 140 C80 142 116 150 148 170",
  life: "M50 140 C76 162 82 206 78 248",
  fate: "M108 248 C106 210 104 170 102 120",
};
const ORDER: PalmLineKey[] = ["heart", "head", "life", "fate"];
const LEN = 200; // longer than any line, so the dash hides it fully

/** A path that draws itself in gold. `len` must be at least the path length. */
export function TracedPath({ d, delay, len = LEN, width = 3.2 }: { d: string; delay: number; len?: number; width?: number }) {
  const [v] = useState(() => new Animated.Value(len));
  const reduced = useReducedMotion();
  useEffect(() => {
    v.setValue(reduced ? 0 : len);
    if (reduced) return;
    const a = Animated.timing(v, { toValue: 0, duration: 1100, delay, easing: Easing.inOut(Easing.cubic), useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [v, delay, reduced, d, len]);
  return <AnimatedPath d={d} stroke={C.gold} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={`${len} ${len}`} strokeDashoffset={v} />;
}

export function PalmDiagram({ highlight = "all", size = 200 }: { highlight?: PalmLineKey | "all" | null; size?: number }) {
  const lit = highlight === "all" ? ORDER : highlight ? [highlight] : [];
  return (
    <Svg width={size} height={size * 1.4} viewBox="0 0 200 280" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={HAND} fill={tint(C.emerald, 0.5)} stroke={C.rose} strokeWidth={1.4} strokeLinejoin="round" />
      <G opacity={0.28}>
        {ORDER.map((k) => <Path key={k} d={LINE_PATHS[k]} stroke={C.ink} strokeWidth={1.6} strokeLinecap="round" fill="none" />)}
      </G>
      {lit.map((k, i) => <TracedPath key={`${k}-${highlight}`} d={LINE_PATHS[k]} delay={150 + i * 450} />)}
    </Svg>
  );
}
