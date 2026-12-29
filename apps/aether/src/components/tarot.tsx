// Today's pull as a tarot card: the Major Arcana for your lucky number, and the
// basket of xStocks trending today in your sign's element, with each stock's
// number (in harmony with yours or not) and its 24-hour move.
import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "@/components/text";
import { Corners, FadeIn, useLoop, useReducedMotion } from "@/components/ui";
import { GLYPH } from "@/components/packs";
import type { Basket, Lucky } from "@/lib/basket";
import { A, C, F, label } from "@/lib/theme";

const FOIL = A.foil;
const TICKS = Array.from({ length: 36 }, (_, i) => i);
const pct = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;

export function TarotCard({ basket, lucky, width = 300, pulled, delay = 0, footer }: { basket: Basket; lucky: Lucky; width?: number; pulled?: string[]; delay?: number; footer?: string }) {
  const reduced = useReducedMotion();
  const glint = useLoop(5200);
  const spin = useLoop(60000);
  const [float] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(float, { toValue: 0, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [reduced, float]);
  const small = width < 280;
  const h = Math.round(width * 1.72);
  const M = Math.round(width * (small ? 0.3 : 0.34));


  return (
    <FadeIn delay={delay} style={{ alignItems: "center" }}>
      <Animated.View style={[s.card, { width, height: h, transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }] }]}
        accessibilityRole="image" accessibilityLabel={`${basket.card.name}. Lucky number ${lucky.n}. Today's basket: ${basket.tickers.join(", ")}.`}>
        <LinearGradient colors={["#17151A", "#0D0C10", "#0A0A0C"]} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={StyleSheet.absoluteFill} />
        {/* Foil frame, doubled, like an engraved card. */}
        <View pointerEvents="none" style={[s.frame, { borderColor: "rgba(216,180,110,0.55)" }]} />
        <View pointerEvents="none" style={[s.frame, { margin: 15, borderColor: "rgba(216,180,110,0.22)" }]} />
        <Corners color={FOIL} />
        {/* A slow glint across the face. */}
        {reduced ? null : (
          <Animated.View pointerEvents="none" style={[s.glint, { height: h * 1.6, transform: [{ translateX: glint.interpolate({ inputRange: [0, 1], outputRange: [-width, width * 1.4] }) }, { rotate: "18deg" }] }]}>
            <LinearGradient colors={["rgba(216,180,110,0)", "rgba(216,180,110,0.10)", "rgba(216,180,110,0)"]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
        )}

        <View style={[s.inner, small && { padding: 22, gap: 10 }]}>
          <View style={s.top}>
            <Text style={s.kicker}>Major Arcana</Text>
            <Text style={s.kicker}>{basket.element} · {basket.sign}</Text>
          </View>
          <View style={{ alignItems: "center", gap: 4, paddingTop: small ? 2 : 8 }}>
            <Text style={[s.numeral, small && { fontSize: 30 }]}>{basket.card.numeral}</Text>
            <Text style={[s.name, small && { fontSize: 24, lineHeight: 27 }]}>{basket.card.name}</Text>
            <Text style={[s.line, small && { fontSize: 12.5, lineHeight: 17 }]}>{basket.card.line}</Text>
          </View>

          {/* An engraved medallion: the sign's glyph in a ring of degree ticks, your number at the top. */}
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", minHeight: M + 26 }}>
            <View style={{ width: M, height: M, alignItems: "center", justifyContent: "center" }}>
              <Animated.View style={[s.medal, { width: M, height: M, borderRadius: M / 2, transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["-20deg", "20deg"] }) }] }]}>
                {TICKS.map((i) => (
                  <View key={i} style={[s.tick, { height: i % 3 === 0 ? 6 : 3, transform: [{ rotate: `${i * 10}deg` }, { translateY: -M / 2 + 4 }] }]} />
                ))}
              </Animated.View>
              <View style={[s.medalInner, { width: M * 0.68, height: M * 0.68, borderRadius: M * 0.34 }]}>
                <Text style={[s.glyph, { fontSize: M * 0.3, lineHeight: M * 0.4 }]}>{GLYPH[basket.sign]}</Text>
              </View>
              <View style={[s.luckyPip, { top: -11 }]}><Text style={s.luckyPipText}>{lucky.n}</Text></View>
            </View>
          </View>
          <View style={s.rule}><View style={s.ruleDot} /></View>
          <Text style={[s.kicker, { textAlign: "center" }]}>{basket.trending ? "Trending today" : "Today’s basket"}</Text>
          <View style={{ gap: small ? 6 : 8 }}>
            {basket.rows.map((r) => {
              const got = pulled?.includes(r.ticker);
              return (
                <View key={r.ticker} style={[s.row, got && s.rowGot]}>
                  <Text style={[s.ticker, small && { fontSize: 14 }]}>{r.ticker}</Text>
                  <Text style={[s.num, r.harmony && { color: A.gold }]}>№{r.number}{r.harmony ? " ✦" : ""}</Text>
                  <Text style={[s.move, { color: r.change === null ? C.faint : r.change >= 0 ? A.up : A.down }]}>{r.change === null ? "—" : pct(r.change)}</Text>
                </View>
              );
            })}
          </View>
          <Text style={s.foot}>
            {footer ?? (lucky.from === "birthday" ? `Lucky number ${lucky.n} · from your birthday` : `Today’s number ${lucky.n} · add your birthday for yours`)}
          </Text>
        </View>
      </Animated.View>
    </FadeIn>
  );
}

/** One plain line under the card about where the moves come from. */
export function TrendNote() {
  return (
    <Text style={s.note}>
      ✦ in harmony with your number. Moves are the last 24 hours of the real xStocks on Solana mainnet, via Jupiter. Pulls pay devnet test tokens. Not financial advice.
    </Text>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 10, overflow: "hidden", borderWidth: 1, borderColor: "rgba(216,180,110,0.35)", boxShadow: "0 30px 80px rgba(0,0,0,0.55), 0 0 60px rgba(216,180,110,0.07)" } as object,
  frame: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, margin: 10, borderWidth: 1, borderRadius: 6 },
  glint: { position: "absolute", top: "-30%", left: 0, width: 90 } as object,
  inner: { flex: 1, padding: 28, gap: 12 },
  top: { flexDirection: "row", justifyContent: "space-between" },
  kicker: { ...label, fontSize: 9, color: "rgba(216,180,110,0.8)" },
  numeral: { color: FOIL, fontFamily: F.serif, fontSize: 38, letterSpacing: 3 },
  name: { color: C.ink, fontFamily: F.serif, fontSize: 30, lineHeight: 33, textAlign: "center", letterSpacing: -0.3 },
  line: { color: C.mute, fontFamily: F.serif, fontStyle: "italic", fontSize: 14, lineHeight: 20, textAlign: "center", maxWidth: 240 },
  medal: { position: "absolute", borderWidth: 1, borderColor: "rgba(216,180,110,0.28)", alignItems: "center", justifyContent: "center" },
  tick: { position: "absolute", width: 1, backgroundColor: "rgba(216,180,110,0.55)" },
  medalInner: { borderWidth: 1, borderColor: "rgba(216,180,110,0.45)", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(216,180,110,0.04)" },
  glyph: { color: FOIL, textAlign: "center" },
  luckyPip: { position: "absolute", minWidth: 22, height: 22, borderRadius: 11, backgroundColor: "#0D0C10", borderWidth: 1, borderColor: FOIL, alignItems: "center", justifyContent: "center" } as object,
  luckyPipText: { color: FOIL, fontFamily: F.mono, fontSize: 11 },
  rule: { height: 1, backgroundColor: "rgba(216,180,110,0.3)", alignItems: "center", justifyContent: "center", marginVertical: 2 },
  ruleDot: { width: 5, height: 5, backgroundColor: FOIL, transform: [{ rotate: "45deg" }] },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 3, borderWidth: 1, borderColor: "rgba(236,234,228,0.08)", backgroundColor: "rgba(236,234,228,0.025)" },
  rowGot: { borderColor: "rgba(229,83,61,0.55)", backgroundColor: "rgba(229,83,61,0.08)" },
  ticker: { color: C.ink, fontFamily: F.mono, fontSize: 15, flex: 1 },
  num: { color: C.mute, fontFamily: F.mono, fontSize: 12 },
  move: { fontFamily: F.mono, fontSize: 13, minWidth: 64, textAlign: "right" },
  foot: { ...label, fontSize: 8.5, color: C.faint, textAlign: "center", paddingTop: 4 },
  note: { color: C.faint, fontSize: 12, lineHeight: 18, textAlign: "center", maxWidth: 420, alignSelf: "center" },
});
