// The shareable match card, drawn at 360×450 and captured at 3× (1080×1350) on
// phones. The web draws the same design on a canvas (lib/shareImage.web.ts).
import type { ComponentRef, Ref } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { SITE, type CardData } from "@/lib/shareCard";
import { C, F, tint } from "@/lib/theme";

const GRAIN = require("../../assets/images/grain.png");
export const CARD_VIEW_W = 360;
export const CARD_VIEW_H = 450;

export type CardRef = ComponentRef<typeof View>;

export function ShareCard({ d, ref }: { d: CardData; ref?: Ref<CardRef> }) {
  return (
    <View ref={ref} collapsable={false} style={s.card}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <RadialGradient id="cardHaze" cx="50%" cy="20%" rx="80%" ry="50%">
            <Stop offset="0" stopColor={C.emerald} stopOpacity={0.8} />
            <Stop offset="1" stopColor={C.bg} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="cardEmber" cx="100%" cy="100%" rx="85%" ry="55%">
            <Stop offset="0" stopColor={C.garnet} stopOpacity={0.35} />
            <Stop offset="1" stopColor={C.bg} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="50%" cy="20%" r="90%" fill="url(#cardHaze)" />
        <Circle cx="100%" cy="100%" r="90%" fill="url(#cardEmber)" />
      </Svg>
      <Image source={GRAIN} resizeMode="repeat" style={[StyleSheet.absoluteFill, s.fill, { opacity: 0.8 }]} fadeDuration={0} />
      <View style={s.frame} />

      <Text style={s.brand}>K I S S M E T</Text>
      <View style={s.circles}>
        <View style={[s.circle, s.left]} />
        <View style={[s.circle, s.right]} />
        <Text style={[s.name, s.nameLeft]} numberOfLines={1}>{d.A}</Text>
        <Text style={[s.name, s.nameRight]} numberOfLines={1}>{d.B}</Text>
        <View style={s.disc}><Text style={s.score}>{d.score}</Text></View>
      </View>
      <Text style={s.verdict}>{d.verdict}</Text>
      <Text style={s.line} numberOfLines={3}>{d.line}</Text>
      <View style={s.stats}>
        {d.stats.map((x) => (
          <View key={x.label} style={s.stat}>
            <Text style={s.statNum}>{x.value}</Text>
            <Text style={s.statLabel}>{x.label}</Text>
          </View>
        ))}
      </View>
      <Text style={s.cta}>Read yours at {SITE}</Text>
    </View>
  );
}

// Coordinates mirror the web canvas, divided by 3.
const s = StyleSheet.create({
  card: { width: CARD_VIEW_W, height: CARD_VIEW_H, backgroundColor: C.bg, overflow: "hidden", alignItems: "center" },
  fill: { width: "100%", height: "100%" },
  frame: { position: "absolute", top: 13, left: 13, right: 13, bottom: 13, borderWidth: 1, borderColor: tint(C.rose, 0.5), borderRadius: 14 },
  brand: { marginTop: 34, color: C.gold, fontSize: 13, fontFamily: F.displayBold },
  circles: { width: 360, height: 170, marginTop: 6 },
  circle: { position: "absolute", top: 8, width: 154, height: 154, borderRadius: 77 },
  left: { left: 57, backgroundColor: tint(C.rose, 0.42) },
  right: { left: 149, backgroundColor: tint(C.garnet, 0.55) },
  name: { position: "absolute", top: 76, width: 70, color: C.ink, fontSize: 14, fontFamily: F.display, textAlign: "center" },
  nameLeft: { left: 65 },
  nameRight: { left: 225 },
  disc: { position: "absolute", left: 145, top: 50, width: 70, height: 70, borderRadius: 35, backgroundColor: C.bg, borderWidth: 2, borderColor: C.gold, alignItems: "center", justifyContent: "center" },
  score: { color: C.gold, fontSize: 34, fontFamily: F.displayBold },
  verdict: { marginTop: 12, color: C.gold, fontSize: 24, fontFamily: F.displayBold },
  line: { marginTop: 10, width: 300, color: C.ink, fontSize: 15, lineHeight: 20, fontFamily: F.serif, textAlign: "center" },
  stats: { position: "absolute", top: 350, left: 30, right: 30, flexDirection: "row", justifyContent: "space-around" },
  stat: { alignItems: "center", width: 96 },
  statNum: { color: C.gold, fontSize: 20, fontFamily: F.displayBold },
  statLabel: { color: C.mute, fontSize: 10, marginTop: 2 },
  cta: { position: "absolute", bottom: 26, color: C.mute, fontSize: 11, letterSpacing: 0.5 },
});
