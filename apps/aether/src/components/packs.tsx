// Pieces for the stock-pack screens: the lacquer lì xì pack, the sign and
// pack-size pickers, the wallet pill, rarity tags, the odds panel, buttons
// and a number that counts up.
import { useEffect, useState } from "react";
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, View, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Path } from "react-native-svg";
import type { Sign } from "@kissmet/engine";
import { SIGNS } from "@kissmet/engine";
import { Text } from "@/components/text";
import { SOFT, tick, useLoop, useReducedMotion } from "@/components/ui";
import { EV, JACKPOT, ODDS, RARITY_COLOR, TIERS, type Rarity, type Tier } from "@/lib/gacha";
import { LAMPORTS_PER_SOL, short } from "@/lib/solana";
import { A, C, F, FROST, H, label, NEON, tint } from "@/lib/theme";

export const GLYPH: Record<Sign, string> = {
  Aries: "♈︎", Taurus: "♉︎", Gemini: "♊︎", Cancer: "♋︎", Leo: "♌︎", Virgo: "♍︎",
  Libra: "♎︎", Scorpio: "♏︎", Sagittarius: "♐︎", Capricorn: "♑︎", Aquarius: "♒︎", Pisces: "♓︎",
};

export const MONO = { fontFamily: F.mono } as const;
type PressState = { pressed: boolean; hovered?: boolean };
export const TIER_NAME: Record<Tier, string> = { 10: "Standard", 25: "Rare", 50: "Whale" };
const web = Platform.OS === "web";

/** A colour as "r,g,b" for building rgba() shadows. */
const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; };

/**
 * The lì xì pack: dark glass with neon edges and a glowing seal, a light that
 * sweeps across it, and a slow float. `glow` lights it in a rarity colour;
 * `shake` makes it tremble before it's opened.
 */
export function Envelope({ sign, w = 112, label: text, glow, shake, still }: { sign: Sign; w?: number; label?: string; glow?: string; shake?: boolean; still?: boolean }) {
  const h = Math.round(w * 1.42);
  const r = w * 0.09;
  const reduced = useReducedMotion();
  const float = useLoop(3200);
  const [sheen] = useState(() => new Animated.Value(0));
  const [jit] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced || still) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(1600),
      Animated.timing(sheen, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(sheen, { toValue: 0, duration: 0, useNativeDriver: true }),
      Animated.delay(2400),
    ]));
    loop.start();
    return () => loop.stop();
  }, [sheen, reduced, still]);
  useEffect(() => {
    if (!shake || reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(jit, { toValue: 1, duration: 70, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(jit, { toValue: -1, duration: 140, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(jit, { toValue: 0, duration: 70, easing: Easing.linear, useNativeDriver: true }),
      Animated.delay(1400),
    ]));
    loop.start();
    return () => loop.stop();
  }, [shake, reduced, jit]);

  const translateY = still ? 0 : float.interpolate({ inputRange: [0, 1], outputRange: [0, -5] });
  const rotate = jit.interpolate({ inputRange: [-1, 1], outputRange: ["-1.4deg", "1.4deg"] });
  const sweep = sheen.interpolate({ inputRange: [0, 1], outputRange: [-w * 1.1, w * 1.3] });
  const c = glow ?? A.gold;
  const shadow = { boxShadow: `0 ${w * 0.22}px ${w * 0.55}px -${w * 0.18}px rgba(${rgb(c)},${glow ? 0.65 : 0.28}), 0 0 0 1px rgba(${rgb(c)},${glow ? 0.5 : 0.18})` } as ViewStyle;
  const seal = w * 0.3;
  const sealY = h * 0.36;
  const inset = w * 0.055;

  return (
    <Animated.View style={[{ width: w, height: h, borderRadius: r, transform: [{ translateY }, { rotate }] }, shadow]}>
      <View style={{ flex: 1, borderRadius: r, overflow: "hidden" }}>
        <LinearGradient colors={["#21144A", "#120C2C", "#080614"]} locations={[0, 0.5, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
        {/* Neon light leaking in from two corners. */}
        <LinearGradient colors={[tint(A.pink, 0.28), "rgba(0,0,0,0)"]} start={{ x: 1, y: 0 }} end={{ x: 0.4, y: 0.5 }} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={["rgba(0,0,0,0)", tint(A.cyan, 0.22)]} start={{ x: 0.6, y: 0.5 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
        <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
          {/* Engraved rings around the seal. */}
          {[0.6, 0.85, 1.12, 1.42, 1.75].map((k) => (
            <Circle key={k} cx={w / 2} cy={sealY} r={seal * k} fill="none" stroke={A.cyan} strokeOpacity={0.12} strokeWidth={0.6} />
          ))}
          {/* The flap, as a fine champagne line. */}
          <Path d={`M ${inset} ${inset * 1.4} Q ${w / 2} ${sealY * 1.55} ${w - inset} ${inset * 1.4}`} fill="none" stroke={A.goldHi} strokeOpacity={0.6} strokeWidth={0.8} />
        </Svg>
        <View style={{ position: "absolute", top: inset, left: inset, right: inset, bottom: inset, borderRadius: r * 0.7, borderWidth: 1, borderColor: tint(A.goldHi, 0.22) }} />
        <View style={{ position: "absolute", top: sealY - seal / 2, left: (w - seal) / 2, width: seal, height: seal, borderRadius: seal / 2, borderWidth: 1, borderColor: tint(A.cyan, 0.8), backgroundColor: "#0A0820", boxShadow: `0 0 ${w * 0.12}px ${tint(A.cyan, 0.45)}, inset 0 0 ${w * 0.06}px ${tint(A.violet, 0.6)}`, alignItems: "center", justifyContent: "center" }}>
          <View style={{ position: "absolute", top: 3, left: 3, right: 3, bottom: 3, borderRadius: seal, borderWidth: 0.5, borderColor: tint(A.pink, 0.45) }} />
          <Text style={{ color: "#EFFBFF", textShadowColor: A.cyan, textShadowRadius: w * 0.05, textShadowOffset: { width: 0, height: 0 }, fontSize: seal * 0.46, fontFamily: F.serif, lineHeight: seal * 0.62 }}>{GLYPH[sign]}</Text>
        </View>
        {text ? <Text style={{ position: "absolute", bottom: inset * 2.2, left: 0, right: 0, textAlign: "center", color: tint(A.goldHi, 0.85), fontSize: Math.max(7.5, w * 0.05), letterSpacing: w * 0.014, ...MONO }}>{text}</Text> : null}
        <Animated.View pointerEvents="none" style={{ position: "absolute", top: -h * 0.3, width: w * 0.45, height: h * 1.6, transform: [{ translateX: sweep }, { rotate: "18deg" }] }}>
          <LinearGradient colors={["rgba(255,255,255,0)", "rgba(230,220,255,0.16)", "rgba(255,255,255,0)"]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

export function RarityTag({ rarity }: { rarity: Rarity }) {
  const c = RARITY_COLOR[rarity];
  return (
    <View style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, borderColor: tint(c, 0.4), borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: tint(c, 0.06) }}>
      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: c }} />
      <Text style={{ ...label, fontSize: 9.5, color: c }}>{rarity}</Text>
    </View>
  );
}

/** Wallet button: shows the address and devnet balance once connected. */
export function WalletPill({ address, lamports, onPress }: { address: string | null; lamports: number | null; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tick(); onPress(); }} accessibilityRole="button" accessibilityLabel={address ? `Wallet ${short(address)}` : "Connect wallet"}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [p.pill, (hovered || pressed) && { borderColor: H.lineStrong, backgroundColor: H.glassHi }]}>
      <View style={[p.dot, { backgroundColor: address ? A.gold : C.faint }, address && ({ boxShadow: `0 0 8px ${A.gold}` } as ViewStyle)]} />
      <Text style={[p.pillText, MONO]}>{address ? short(address) : "Connect wallet"}</Text>
      {address && lamports !== null ? <Text style={[p.pillText, MONO, { color: C.mute }]}>{(lamports / LAMPORTS_PER_SOL).toFixed(2)} SOL</Text> : null}
    </Pressable>
  );
}

export function DevnetBadge() {
  const v = useLoop(1400);
  return (
    <View style={p.badge}>
      <Animated.View style={[p.badgeDot, { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }]} />
      <Text style={p.badgeText}>Devnet</Text>
    </View>
  );
}

/** The twelve signs as engraved tiles; scrolls sideways on phones, wraps on wide screens. */
export function SignPicker({ value, onChange, mine, wrap }: { value: Sign; onChange: (s: Sign) => void; mine?: Sign | null; wrap?: boolean }) {
  const items = SIGNS.map((x) => {
    const on = x === value;
    return (
      <Pressable key={x} onPress={() => { tick(); onChange(x); }} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={x === mine ? `${x}, your sign` : x}
        style={({ hovered }: PressState) => [p.sign, hovered && !on && { borderColor: H.lineStrong }, on && p.signOn]}>
        <Text style={[p.signGlyph, on && { color: A.goldHi }]}>{GLYPH[x]}</Text>
        <Text style={[p.signName, on && { color: C.ink }]} numberOfLines={1}>{x}</Text>
        {x === mine ? <View style={p.signMine} /> : null}
      </Pressable>
    );
  });
  if (wrap) return <View style={[p.signRow, { flexWrap: "wrap" }]} accessibilityRole="radiogroup" accessibilityLabel="Sign">{items}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={p.signRow} style={{ marginHorizontal: -20 }} accessibilityRole="radiogroup" accessibilityLabel="Sign">
      <View style={{ width: 12 }} />{items}<View style={{ width: 12 }} />
    </ScrollView>
  );
}

/** Standard, Rare, Whale. */
export function TierPicker({ value, onChange }: { value: Tier; onChange: (t: Tier) => void }) {
  return (
    <View style={p.seg} accessibilityRole="radiogroup" accessibilityLabel="Pack size">
      {TIERS.map((t) => {
        const on = t === value;
        return (
          <Pressable key={t} onPress={() => { tick(); onChange(t); }} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`$${t}`}
            style={({ hovered }: PressState) => [p.segBtn, hovered && !on && { backgroundColor: H.glassHi }, on && p.segOn]}>
            <Text style={[p.segPrice, on && { color: C.onInk }]}>${t}</Text>
            <Text style={[p.segName, on && { color: tint(C.onInk, 0.6) }]}>{TIER_NAME[t]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A dollar amount that counts up from zero. */
export function CountUp({ value, style, delay = 0 }: { value: number; style?: object; delay?: number }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const v = new Animated.Value(0);
    const id = v.addListener(({ value: x }) => setShown(x));
    Animated.timing(v, { toValue: value, duration: 1400, delay, easing: SOFT, useNativeDriver: false }).start();
    return () => { v.removeListener(id); v.stopAnimation(); };
  }, [value, reduced, delay]);
  return <Text style={style}>${(reduced ? value : shown).toFixed(2)}</Text>;
}

/** Odds, value range per rarity, and the expected payout. */
export function OddsPanel({ tier, onVerify }: { tier: Tier; onVerify?: () => void }) {
  const scale = tier / 10;
  const usd = (n: number) => `$${Math.round(n * scale)}`;
  return (
    <View style={p.odds}>
      <View style={p.row}>
        <Text style={p.tag}>Odds & value</Text>
        <Text style={p.small}>Same odds for every sign</Text>
      </View>
      <View style={p.bar}>
        {ODDS.map((o) => <View key={o.rarity} style={{ flex: Math.max(o.p, 0.02), backgroundColor: RARITY_COLOR[o.rarity], borderRadius: 2 }} />)}
      </View>
      <View style={{ gap: 2 }}>
        {ODDS.map((o) => (
          <View key={o.rarity} style={p.oddsRow}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: RARITY_COLOR[o.rarity] }} />
              <Text style={p.oddsName}>{o.rarity}</Text>
            </View>
            <Text style={[p.oddsNum, MONO, { width: 52, textAlign: "right" }]}>{Math.round(o.p * 100)}%</Text>
            <Text style={[p.oddsNum, MONO, { width: 96, textAlign: "right", color: C.mute }]}>{usd(o.lo)}–{usd(o.hi)}</Text>
          </View>
        ))}
      </View>
      <View style={[p.row, p.foot]}>
        <Text style={p.small}>Average back <Text style={[p.strong, MONO]}>${(EV * tier).toFixed(2)}</Text></Text>
        <Text style={p.small}>Top prize <Text style={[p.strong, MONO, { color: A.goldHi }]}>${JACKPOT(tier)}</Text></Text>
        {onVerify ? <Text style={p.link} onPress={onVerify} accessibilityRole="link">How it’s fair →</Text> : null}
      </View>
    </View>
  );
}


/**
 * The main action. Champagne by default; pass `color` for a plain one
 * (C.ink gives the white button).
 */
export function Cta({ children, onPress, disabled, color, textColor, label: a11y }: { children: string; onPress: () => void; disabled?: boolean; color?: string; textColor?: string; label?: string }) {
  const gold = !color || color === A.gold;
  return (
    <Pressable onPress={() => { tick(); onPress(); }} disabled={disabled} accessibilityRole="button" accessibilityLabel={a11y ?? children} accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed, hovered }: PressState) => [p.cta, !gold && { backgroundColor: color }, gold && p.ctaGold, hovered && !disabled && { opacity: 0.92 }, disabled && { opacity: 0.35 }, pressed && { transform: [{ scale: 0.985 }] }]}>
      {gold ? <LinearGradient colors={[...NEON]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 14 }]} /> : null}
      <Text style={[p.ctaText, { color: textColor ?? (gold ? "#FFFFFF" : C.onInk) }]}>{children}</Text>
    </Pressable>
  );
}

export function Ghost({ children, onPress, disabled, style, textStyle }: { children: string; onPress: () => void; disabled?: boolean; style?: object; textStyle?: object }) {
  return (
    <Pressable onPress={() => { tick(); onPress(); }} disabled={disabled} accessibilityRole="button" accessibilityLabel={children} accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed, hovered }: PressState) => [p.ghost, style, (hovered || pressed) && !disabled && { borderColor: H.lineStrong, backgroundColor: H.glassHi }, disabled && { opacity: 0.4 }]}>
      <Text style={[p.ghostText, textStyle]}>{children}</Text>
    </Pressable>
  );
}

const lift = FROST;

export const p = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", gap: 9, backgroundColor: H.glass, borderColor: H.line, borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, minHeight: 38, ...FROST },
  dot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { color: C.ink, fontSize: 12 },
  badge: { flexDirection: "row", alignItems: "center", gap: 7, borderColor: H.line, borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5, alignSelf: "flex-start" },
  badgeDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: A.up, boxShadow: `0 0 8px ${A.up}` } as ViewStyle,
  badgeText: { ...label, fontSize: 9, color: C.body },
  sign: { width: 74, height: 86, borderRadius: 16, borderColor: H.line, borderWidth: 1, backgroundColor: H.glass, ...FROST, alignItems: "center", justifyContent: "center", gap: 6 },
  signOn: { borderColor: tint(A.gold, 0.85), backgroundColor: tint(A.violet, 0.16), boxShadow: `0 0 22px -6px ${A.violet}, inset 0 0 14px -6px ${A.cyan}` } as ViewStyle,
  signGlyph: { color: C.mute, fontSize: 24, fontFamily: F.serif, lineHeight: 28 },
  signName: { color: C.mute, fontSize: 10.5, fontWeight: "500", letterSpacing: 0.3 },
  signMine: { position: "absolute", top: 8, right: 8, width: 4, height: 4, borderRadius: 2, backgroundColor: A.gold },
  signRow: { flexDirection: "row", gap: 8 },
  seg: { flexDirection: "row", borderColor: H.line, borderWidth: 1, borderRadius: 16, padding: 4, gap: 4, backgroundColor: H.glass, ...FROST },
  segBtn: { flex: 1, height: 56, borderRadius: 12, alignItems: "center", justifyContent: "center", gap: 1 },
  segOn: { backgroundColor: C.ink, boxShadow: `0 0 22px -6px ${A.violet}` } as ViewStyle,
  segPrice: { color: C.ink, fontSize: 16, fontWeight: "500", fontFamily: F.mono },
  segName: { color: C.mute, fontSize: 10.5, letterSpacing: 0.4 },
  odds: { borderColor: H.line, borderWidth: 1, borderRadius: 22, backgroundColor: H.glass, padding: 20, gap: 14, ...lift },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" },
  bar: { flexDirection: "row", height: 4, gap: 3 },
  oddsRow: { flexDirection: "row", alignItems: "center", paddingVertical: 7, borderBottomColor: H.line, borderBottomWidth: StyleSheet.hairlineWidth },
  oddsName: { color: C.body, fontSize: 13.5 },
  oddsNum: { color: C.ink, fontSize: 12.5 },
  small: { color: C.mute, fontSize: 12, lineHeight: 18 },
  strong: { color: C.ink, fontSize: 12 },
  foot: { paddingTop: 2 },
  link: { color: A.gold, fontSize: 12.5 },
  glassCard: { borderRadius: 22, borderColor: H.line, borderWidth: 1, backgroundColor: H.glass, padding: 20, overflow: "hidden", ...lift },
  cta: { height: 54, borderRadius: 14, alignItems: "center", justifyContent: "center", overflow: "hidden", paddingHorizontal: 20 },
  ctaGold: { boxShadow: "0 12px 36px -10px rgba(168,85,247,0.8), 0 0 0 1px rgba(255,255,255,0.12) inset" } as ViewStyle,
  ctaText: { fontSize: 15.5, fontWeight: "600", letterSpacing: 0.2 },
  ghost: { height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center", borderColor: H.line, borderWidth: 1, backgroundColor: H.glass, paddingHorizontal: 16, ...FROST },
  ghostText: { color: C.ink, fontSize: 14, fontWeight: "500" },
  tag: { ...label, fontSize: 9.5, color: C.mute },
  faint: { color: C.faint, fontSize: 11.5, lineHeight: 17 },
});
export { web as isWeb };
