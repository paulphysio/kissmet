// Pieces for the stock-pack screens: the red lì xì envelope, the wallet pill,
// rarity tags and an odds panel.
import { useEffect, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import type { Sign } from "@kissmet/engine";
import { useReducedMotion, tick } from "@/components/ui";
import { EV, JACKPOT, ODDS, RARITY_COLOR, type Rarity, type Tier } from "@/lib/gacha";
import { LAMPORTS_PER_SOL, short } from "@/lib/solana";
import { C, W, label, tint } from "@/lib/theme";

export const GLYPH: Record<Sign, string> = {
  Aries: "♈︎", Taurus: "♉︎", Gemini: "♊︎", Cancer: "♋︎", Leo: "♌︎", Virgo: "♍︎",
  Libra: "♎︎", Scorpio: "♏︎", Sagittarius: "♐︎", Capricorn: "♑︎", Aquarius: "♒︎", Pisces: "♓︎",
};

export const MONO = { fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" } as const;

/** The red envelope. `shake` wobbles it; `glow` paints a halo in a rarity colour. */
export function Envelope({ sign, w = 112, label: text, glow, shake }: { sign: Sign; w?: number; label?: string; glow?: string; shake?: boolean }) {
  const h = Math.round(w * 1.36);
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!shake || reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 90, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(v, { toValue: -1, duration: 180, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 90, easing: Easing.linear, useNativeDriver: true }),
      Animated.delay(260),
    ]));
    loop.start();
    return () => loop.stop();
  }, [shake, reduced, v]);
  const rotate = v.interpolate({ inputRange: [-1, 1], outputRange: ["-3deg", "3deg"] });
  return (
    <Animated.View style={[{ width: w, height: h, borderRadius: w * 0.13, backgroundColor: W.red, overflow: "hidden", alignItems: "center", justifyContent: "flex-end", transform: [{ rotate }] },
      glow ? { shadowColor: glow, shadowOpacity: 0.9, shadowRadius: 40, shadowOffset: { width: 0, height: 0 } } : null]}>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: h * 0.6, backgroundColor: W.redDeep, opacity: 0.55 }} />
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, height: h * 0.34, backgroundColor: W.flap, borderBottomLeftRadius: w / 2, borderBottomRightRadius: w / 2, borderBottomWidth: 2, borderColor: W.gold }} />
      <View style={{ position: "absolute", top: h * 0.34 - w * 0.18, width: w * 0.36, height: w * 0.36, borderRadius: w * 0.18, backgroundColor: W.gold, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: "#7A1020", fontSize: w * 0.17, fontWeight: "800" }}>{GLYPH[sign]}</Text>
      </View>
      {text ? <Text style={{ color: "#FFD9DE", fontSize: Math.max(9, w * 0.08), letterSpacing: 2, marginBottom: w * 0.1, ...MONO }}>{text}</Text> : null}
    </Animated.View>
  );
}

export function RarityTag({ rarity }: { rarity: Rarity }) {
  const c = RARITY_COLOR[rarity];
  return (
    <View style={{ alignSelf: "flex-start", borderColor: c, borderWidth: 1, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 }}>
      <Text style={{ color: c, fontSize: 10, fontWeight: "800", letterSpacing: 1.5, ...MONO }}>{rarity.toUpperCase()}</Text>
    </View>
  );
}

/** Wallet button: shows the address and devnet balance once connected. */
export function WalletPill({ address, lamports, onPress }: { address: string | null; lamports: number | null; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tick(); onPress(); }} accessibilityRole="button" accessibilityLabel={address ? `Wallet ${short(address)}` : "Connect wallet"}
      style={({ pressed }) => [p.pill, pressed && { opacity: 0.8 }]}>
      <View style={[p.dot, { backgroundColor: address ? W.green : C.faint }]} />
      <Text style={[p.pillText, MONO]}>{address ? short(address) : "Connect wallet"}</Text>
      {address && lamports !== null ? <Text style={[p.pillText, MONO, { color: C.mute }]}>{(lamports / LAMPORTS_PER_SOL).toFixed(2)} SOL</Text> : null}
    </Pressable>
  );
}

export function DevnetBadge() {
  return <View style={p.badge}><Text style={[p.badgeText, MONO]}>DEVNET</Text></View>;
}

/** Odds bar, tiers and the expected payout. */
export function OddsPanel({ tier, onVerify }: { tier: Tier; onVerify?: () => void }) {
  const scale = tier / 10;
  const usd = (n: number) => `$${Math.round(n * scale)}`;
  return (
    <View style={p.odds}>
      <View style={p.row}>
        <Text style={p.oddsTitle}>Odds & value</Text>
        <Text style={[p.small, MONO]}>Same odds for every sign</Text>
      </View>
      <View style={p.bar}>
        {ODDS.map((o) => <View key={o.rarity} style={{ flex: Math.max(o.p, 0.015), backgroundColor: RARITY_COLOR[o.rarity] }} />)}
      </View>
      <View style={p.cols}>
        {ODDS.map((o) => (
          <View key={o.rarity} style={{ flex: 1, gap: 1 }}>
            <Text style={[p.colHead, { color: RARITY_COLOR[o.rarity] }]}>{o.rarity}</Text>
            <Text style={[p.colNum, MONO]}>{Math.round(o.p * 100)}%</Text>
            <Text style={[p.small, MONO]}>{usd(o.lo)}–{usd(o.hi)}</Text>
          </View>
        ))}
      </View>
      <View style={[p.row, p.foot]}>
        <Text style={p.small}>Avg payout <Text style={[p.strong, MONO]}>${(EV * tier).toFixed(2)}</Text></Text>
        <Text style={p.small}>Jackpot <Text style={[p.strong, MONO, { color: W.gold }]}>${JACKPOT(tier)}</Text></Text>
        {onVerify ? <Text style={p.link} onPress={onVerify} accessibilityRole="link">How it’s fair ↗</Text> : null}
      </View>
    </View>
  );
}

export const p = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: W.glass, borderColor: C.edge, borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, minHeight: 40 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  pillText: { color: C.ink, fontSize: 12 },
  badge: { borderColor: W.green, borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  badgeText: { color: W.green, fontSize: 10, fontWeight: "700" },
  odds: { borderColor: C.edge, borderWidth: 1, borderRadius: 18, backgroundColor: "#0e0c14", padding: 14, gap: 10 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" },
  oddsTitle: { color: C.ink, fontSize: 13, fontWeight: "800" },
  bar: { flexDirection: "row", height: 8, borderRadius: 4, overflow: "hidden" },
  cols: { flexDirection: "row", gap: 6 },
  colHead: { fontSize: 11, fontWeight: "800" },
  colNum: { color: C.ink, fontSize: 12 },
  small: { color: C.mute, fontSize: 11 },
  strong: { color: C.ink, fontSize: 11 },
  foot: { borderTopColor: C.edge, borderTopWidth: 1, paddingTop: 8 },
  link: { color: W.green, fontSize: 11, textDecorationLine: "underline" },
  glassCard: { borderRadius: 22, borderColor: W.glassEdge, borderWidth: 1, backgroundColor: W.glass, padding: 16, overflow: "hidden" },
  cta: { height: 54, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: W.green },
  ctaText: { color: "#07060B", fontSize: 16, fontWeight: "800", letterSpacing: 0.3 },
  ghost: { height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center", borderColor: C.edge, borderWidth: 1, backgroundColor: W.glass },
  ghostText: { color: C.ink, fontSize: 14, fontWeight: "700" },
  tag: { ...label, fontSize: 10, color: C.mute },
  faint: { color: tint(C.ink, 0.5), fontSize: 11 },
});

/** A big call-to-action button. */
export function Cta({ children, onPress, disabled, color = W.green, textColor = "#07060B", label: a11y }: { children: string; onPress: () => void; disabled?: boolean; color?: string; textColor?: string; label?: string }) {
  return (
    <Pressable onPress={() => { tick(); onPress(); }} disabled={disabled} accessibilityRole="button" accessibilityLabel={a11y ?? children} accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed }) => [p.cta, { backgroundColor: color }, disabled && { opacity: 0.4 }, pressed && { transform: [{ scale: 0.98 }] }]}>
      <Text style={[p.ctaText, { color: textColor }]}>{children}</Text>
    </Pressable>
  );
}

export function Ghost({ children, onPress, disabled, style, textStyle }: { children: string; onPress: () => void; disabled?: boolean; style?: object; textStyle?: object }) {
  return (
    <Pressable onPress={() => { tick(); onPress(); }} disabled={disabled} accessibilityRole="button" accessibilityLabel={children} accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed }) => [p.ghost, style, disabled && { opacity: 0.4 }, pressed && { opacity: 0.8 }]}>
      <Text style={[p.ghostText, textStyle]}>{children}</Text>
    </Pressable>
  );
}
