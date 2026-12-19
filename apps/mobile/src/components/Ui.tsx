// Small shared pieces for the newer screens: a section card, titled rows of
// text and a drawn Moon. Same emerald-and-gold look as the rest of the app.
import type { ReactNode } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { FadeIn } from "@/components/motion";
import { C, F, tint } from "@/lib/theme";

export function Card({ title, right, delay = 0, style, children }: {
  title?: string; right?: string; delay?: number; style?: StyleProp<ViewStyle>; children: ReactNode;
}) {
  return (
    <FadeIn delay={delay}>
      <View style={[u.card, style]}>
        {title ? (
          <View style={u.head}>
            <Text style={u.title}>{title}</Text>
            {right ? <Text style={u.right}>{right}</Text> : null}
          </View>
        ) : null}
        {children}
      </View>
    </FadeIn>
  );
}

export function Rows({ rows }: { rows: { title: string; text: string }[] }) {
  return (
    <View style={{ gap: 10 }}>
      {rows.map((r, i) => (
        <View key={`${r.title}-${i}`} style={u.row}>
          {r.title ? <Text style={u.label}>{r.title}</Text> : null}
          <Text style={u.body}>{r.text}</Text>
        </View>
      ))}
    </View>
  );
}

/** The Moon as it looks now: `angle` is Moon minus Sun, 0 new, 180 full. */
export function MoonDisc({ angle, size = 64 }: { angle: number; size?: number }) {
  const f = angle / 360;
  const r = 20;
  const g = f < 0.5 ? f : 1 - f;
  const rx = r * Math.abs(Math.cos(2 * Math.PI * g));
  const sweep = g < 0.25 ? 0 : 1;
  return (
    <Svg width={size} height={size} viewBox="-24 -24 48 48" accessibilityLabel="The Moon's phase">
      <Circle r={r} fill={tint(C.card, 1)} stroke={C.cardEdge} strokeWidth={0.8} />
      <Path
        d={`M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${sweep} 0 ${-r}Z`}
        fill={C.gold}
        transform={f >= 0.5 ? "scale(-1,1)" : undefined}
      />
    </Svg>
  );
}

export const u = StyleSheet.create({
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 10 },
  title: { color: C.rose, fontSize: 16, fontFamily: F.display, letterSpacing: 1, flexShrink: 1 },
  right: { color: C.gold, fontSize: 18, fontFamily: F.displayBold },
  row: { gap: 3 },
  label: { color: C.gold, fontSize: 13, fontFamily: F.display, letterSpacing: 0.5 },
  body: { color: C.ink, fontSize: 15, lineHeight: 22 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19 },
});
