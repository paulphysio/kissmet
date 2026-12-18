// Full synastry for the current pair: the strongest links, seven themes, every
// aspect in plain words, where each person's planets land in the other's
// houses, and both charts side by side.
import { useEffect, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { compatibility, type Aspect, type AspectName, type Compatibility } from "@kissmet/engine";
import { afterPaint, FadeIn, GrowBar, PressableScale, SkeletonCard, SoundToggle, Starfield, tap } from "@/components/motion";
import { Orbit } from "@/components/Orbit";
import { Divider, Inlay } from "@/components/Ornament";
import { getPair } from "@/lib/pair";
import { Paywall } from "@/components/Paywall";
import { pairKey, useAccess } from "@/lib/premium";
import {
  aspectMeaning, aspectTitle, closeness, GLYPH, isEasy, LOVE_HOUSES, overlayText, placement, POINT_NAME, POINTS, THEMES,
} from "@/lib/synastry";
import { C, F, tint } from "@/lib/theme";

const ASPECT_GLYPH: Record<AspectName, string> = { conjunction: "☌", sextile: "⚹", square: "□", trine: "△", opposition: "☍" };
const FIRST = 5; // links shown per list before "Show all"

export default function Synastry() {
  const insets = useSafeAreaInsets();
  const [pair] = useState(getPair);
  const key = pair ? pairKey(pair.a, pair.b) : null;
  const access = useAccess(key);
  const [c, setC] = useState<Compatibility | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!pair) return;
    return afterPaint(() => {
      try { setC(compatibility(pair.a, pair.b)); } catch { setError(true); }
    }, 120);
  }, [pair]);

  if (!pair) return <Redirect href="/" />;

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={30} />
      <ScrollView contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 48 }]}>
        <View style={s.topBar}>
          <PressableScale onPress={() => router.back()} style={s.back} accessibilityLabel="Back">
            <Text style={s.backText}>‹</Text>
          </PressableScale>
          <Text style={s.topTitle}>Synastry</Text>
          <SoundToggle style={s.back} />
        </View>
        {error ? (
          <View style={s.card}>
            <Text style={s.secTitle}>Something went wrong</Text>
            <Text style={s.body}>We couldn’t read these two charts. Go back and check the birth details.</Text>
          </View>
        ) : !c ? (
          <View style={{ gap: 14 }}>
            <View style={s.loading}><Orbit size={130} speed={2600} /></View>
            <SkeletonCard lines={4} />
            <SkeletonCard lines={6} />
          </View>
        ) : !access.open ? (
          <Paywall what="the full synastry" pair={key!} info={access.info} names={`${pair.a.name} and ${pair.b.name}`} />
        ) : (
          <Body c={c} />
        )}
      </ScrollView>
    </View>
  );
}

function Body({ c }: { c: Compatibility }) {
  const A = c.A.name, B = c.B.name;
  const w = c.systems.western;
  const top = w.aspects.slice(0, 3);
  const rest = w.aspects.slice(3);
  const easy = rest.filter(isEasy);
  const hard = rest.filter((x) => !isEasy(x));
  const overlays = w.overlays.map((o) => overlayText(o, A, B)).sort((x, y) => Number(LOVE_HOUSES.has(y.house)) - Number(LOVE_HOUSES.has(x.house)));
  const noTime = !c.A.chart.birth.timeKnown || !c.B.chart.birth.timeKnown;
  let i = 0;
  const next = () => 150 + 110 * i++;

  return (
    <View style={{ gap: 14 }}>
      <FadeIn delay={50}>
        <View style={s.hero}>
          <Text style={s.names}>{A} <Text style={s.amp}>&</Text> {B}</Text>
          <Text style={s.lede}>How your two birth charts talk to each other.</Text>
          <Text style={s.score}>{w.score}</Text>
          <Text style={s.scoreLabel}>Western synastry score</Text>
          <Divider style={{ width: 160, alignSelf: "center" }} />
        </View>
      </FadeIn>

      <Section title="The strongest threads" delay={next()}>
        {top.length === 0 && <Text style={s.body}>Your charts barely touch. You’d be building this from scratch, which can be its own kind of freedom.</Text>}
        {top.map((x, j) => (
          <View key={j} style={[s.thread, j > 0 && s.rule]}>
            <AspectHead x={x} A={A} B={B} big />
            <Text style={s.body}>{aspectMeaning(x, A, B)}</Text>
          </View>
        ))}
      </Section>

      <Section title="Seven themes" delay={next()}>
        {THEMES.map(([k, label, hint], j) => (
          <View key={k} style={s.barRow}>
            <View style={s.barHead}>
              <Text style={s.barLabel}>{label}</Text>
              <Text style={s.barNum}>{w.themes[k]}</Text>
            </View>
            <GrowBar pct={w.themes[k]} delay={500 + j * 80} color={k === "friction" ? C.garnet : C.rose} />
            <Text style={s.small}>{hint}</Text>
          </View>
        ))}
      </Section>

      <LinkList title="Where it flows" note="Links that come easily." items={easy} A={A} B={B} delay={next()} />
      <LinkList title="Where it rubs" note="Links that take work. These are also where you grow." items={hard} A={A} B={B} delay={next()} />

      <Section title="Where you land in each other's life" delay={next()}>
        {noTime || overlays.length === 0 ? (
          <Text style={s.body}>
            Add a birth time for {noTime && !c.A.chart.birth.timeKnown && !c.B.chart.birth.timeKnown ? "both of you" : !c.A.chart.birth.timeKnown ? A : B} to see which parts of each other’s life you light up. Houses need the exact time and place.
          </Text>
        ) : (
          overlays.map((o, j) => (
            <View key={j} style={[s.thread, j > 0 && s.rule]}>
              <View style={s.headRow}>
                <Text style={[s.linkTitle, { flex: 1 }]}>{o.title}</Text>
                <Text style={[s.tag, LOVE_HOUSES.has(o.house) && s.tagLove]}>{LOVE_HOUSES.has(o.house) ? "love house" : `house ${o.house}`}</Text>
              </View>
              <Text style={s.body}>{o.meaning}</Text>
            </View>
          ))
        )}
      </Section>

      <Section title="Your two charts" delay={next()}>
        <View style={s.tableHead}>
          <Text style={[s.cellPoint, s.th]} />
          <Text style={[s.cell, s.th]} numberOfLines={1}>{A}</Text>
          <Text style={[s.cell, s.th, { color: C.garnet }]} numberOfLines={1}>{B}</Text>
        </View>
        {POINTS.map((p) => {
          const a = placement(c.A.chart, p), b = placement(c.B.chart, p);
          if (!a && !b) return null;
          return (
            <View key={p} style={s.tr}>
              <Text style={s.cellPoint}><Text style={s.glyph}>{GLYPH[p]}</Text>  {POINT_NAME[p]}</Text>
              <Text style={s.cell}>{a ?? "—"}</Text>
              <Text style={s.cell}>{b ?? "—"}</Text>
            </View>
          );
        })}
        <Text style={s.small}>Tropical zodiac, degrees within the sign.</Text>
      </Section>

      <FadeIn delay={next()}>
        {c.caveats.map((x) => <Text key={x} style={s.caveat}>{x}</Text>)}
        <Text style={s.caveat}>For entertainment and reflection.</Text>
      </FadeIn>
    </View>
  );
}

function AspectHead({ x, A, B, big }: { x: Aspect; A: string; B: string; big?: boolean }) {
  const easy = isEasy(x);
  return (
    <View style={s.headRow}>
      <Text style={s.pairGlyph}>{GLYPH[x.a]} {ASPECT_GLYPH[x.aspect]} {GLYPH[x.b]}</Text>
      <Text style={[big ? s.threadTitle : s.linkTitle, { flex: 1 }]}>{aspectTitle(x, A, B)}</Text>
      <Text style={[s.tag, easy ? s.tagEasy : s.tagHard]}>{easy ? "easy" : x.aspect === "conjunction" ? "intense" : "tense"} · {closeness(x)}</Text>
    </View>
  );
}

function LinkList({ title, note, items, A, B, delay }: { title: string; note: string; items: Aspect[]; A: string; B: string; delay: number }) {
  const [all, setAll] = useState(false);
  if (items.length === 0) return null;
  const shown = all ? items : items.slice(0, FIRST);
  return (
    <Section title={title} delay={delay} count={items.length}>
      <Text style={s.small}>{note}</Text>
      {shown.map((x, j) => (
        <View key={j} style={[s.thread, s.rule]}>
          <AspectHead x={x} A={A} B={B} />
          <Text style={s.body}>{aspectMeaning(x, A, B)}</Text>
        </View>
      ))}
      {items.length > FIRST && (
        <PressableScale onPress={() => { tap(); setAll(!all); }} style={s.more} accessibilityLabel={all ? "Show fewer" : `Show all ${items.length}`}>
          <Text style={s.moreText}>{all ? "Show fewer" : `Show all ${items.length}`}</Text>
        </PressableScale>
      )}
    </Section>
  );
}

function Section({ title, count, delay, children }: { title: string; count?: number; delay: number; children: ReactNode }) {
  return (
    <FadeIn delay={delay}>
      <View style={s.card}>
        <View style={s.secHead}>
          <Text style={s.secTitle}>{title}</Text>
          {count !== undefined && <Text style={s.secCount}>{count}</Text>}
        </View>
        {children}
      </View>
    </FadeIn>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 16 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  loading: { alignItems: "center", paddingVertical: 16 },
  hero: { alignItems: "center", gap: 6, paddingVertical: 8 },
  names: { color: C.gold, fontSize: 28, fontFamily: F.displayBold, textAlign: "center" },
  amp: { color: C.garnet },
  lede: { color: C.ink, fontSize: 19, fontFamily: F.serif, textAlign: "center" },
  score: { color: C.gold, fontSize: 44, fontFamily: F.displayBold, marginTop: 6 },
  scoreLabel: { color: C.mute, fontSize: 12, letterSpacing: 1 },
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  secHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  secTitle: { color: C.rose, fontSize: 16, fontFamily: F.display, letterSpacing: 1, flexShrink: 1 },
  secCount: { color: C.mute, fontSize: 14, fontFamily: F.display },
  body: { color: C.ink, fontSize: 15, lineHeight: 22 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19 },
  thread: { gap: 6 },
  rule: { borderTopColor: C.cardEdge, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
  headRow: { flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" },
  pairGlyph: { color: C.gold, fontSize: 15, minWidth: 58 },
  threadTitle: { color: C.gold, fontSize: 16, fontFamily: F.display, minWidth: 160 },
  linkTitle: { color: C.ink, fontSize: 14, fontWeight: "600", minWidth: 160 },
  tag: { color: C.mute, fontSize: 11, borderColor: C.cardEdge, borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, overflow: "hidden" },
  tagEasy: { color: C.good, borderColor: tint(C.good, 0.4) },
  tagHard: { color: C.garnet, borderColor: tint(C.garnet, 0.5) },
  tagLove: { color: C.gold, borderColor: tint(C.gold, 0.5) },
  barRow: { gap: 4 },
  barHead: { flexDirection: "row", justifyContent: "space-between" },
  barLabel: { color: C.ink, fontSize: 15 },
  barNum: { color: C.ink, fontSize: 15, fontFamily: F.display },
  more: { alignSelf: "center", paddingVertical: 10, paddingHorizontal: 16 },
  moreText: { color: C.gold, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  tableHead: { flexDirection: "row", paddingBottom: 6, borderBottomColor: C.cardEdge, borderBottomWidth: StyleSheet.hairlineWidth },
  tr: { flexDirection: "row", paddingVertical: 6 },
  th: { color: C.gold, fontFamily: F.display, fontSize: 13 },
  cellPoint: { flex: 1.15, color: C.mute, fontSize: 14 },
  cell: { flex: 1, color: C.ink, fontSize: 14 },
  glyph: { color: C.gold },
  caveat: { color: C.mute, fontSize: 12, textAlign: "center", marginTop: 4 },
});
