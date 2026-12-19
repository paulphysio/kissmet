// The full report: how the two of them show up in six areas of real life,
// each with what happens, the chart links behind it and what each can do.
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { compatibility, type Compatibility, type Person } from "@kissmet/engine";
import { BeyondCard } from "@/components/BeyondCard";
import { IntimacyCard } from "@/components/IntimacyCard";
import { afterPaint, FadeIn, GrowBar, PressableScale, SkeletonCard, SoundToggle, Starfield } from "@/components/motion";
import { Orbit } from "@/components/Orbit";
import { Divider, Inlay } from "@/components/Ornament";
import { getPair } from "@/lib/pair";
import { Paywall } from "@/components/Paywall";
import { pairKey, useAccess } from "@/lib/premium";
import { showUp, type Area, type ShowUpReport } from "@/lib/showUp";
import { C, F, tint } from "@/lib/theme";
import { bottomLine, flags } from "@/lib/advice";
import { scenarios } from "@/lib/scenarios";
import { Rows } from "@/components/Ui";

const VERDICT_COLOR: Record<Area["verdict"], string> = { "A strength": C.good, Workable: C.gold, "Needs work": C.garnet };

export default function Report() {
  const insets = useSafeAreaInsets();
  const [pair] = useState(getPair);
  const key = pair ? pairKey(pair.a, pair.b) : null;
  const access = useAccess(key);
  const [r, setR] = useState<ShowUpReport | null>(null);
  const [caveats, setCaveats] = useState<string[]>([]);
  const [stars, setStars] = useState(0);
  const [comp, setComp] = useState<Compatibility | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!pair) return;
    return afterPaint(() => {
      try {
        const c = compatibility(pair.a, pair.b);
        setCaveats(c.caveats);
        setStars(c.overall);
        setComp(c);
        setR(showUp(c));
      } catch { setError(true); }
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
          <Text style={s.topTitle}>Full report</Text>
          <SoundToggle style={s.back} />
        </View>
        {error ? (
          <View style={s.card}>
            <Text style={s.secTitle}>Something went wrong</Text>
            <Text style={s.body}>We couldn’t build this report. Go back and check the birth details.</Text>
          </View>
        ) : !r ? (
          <View style={{ gap: 14 }}>
            <View style={s.loading}><Orbit size={130} speed={2600} /></View>
            <SkeletonCard lines={6} />
            <SkeletonCard lines={5} />
          </View>
        ) : !access.open ? (
          <Paywall what="this full report" pair={key!} info={access.info} names={`${pair.a.name} and ${pair.b.name}`} />
        ) : (
          <Body r={r} caveats={caveats} pa={pair.a} pb={pair.b} stars={stars} comp={comp} />
        )}
      </ScrollView>
    </View>
  );
}

function Body({ r, caveats, pa, pb, stars, comp }: { r: ShowUpReport; caveats: string[]; pa: Person; pb: Person; stars: number; comp: Compatibility | null }) {
  let i = 0;
  const next = () => 150 + 110 * i++;
  return (
    <View style={{ gap: 14 }}>
      <FadeIn delay={50}>
        <View style={s.hero}>
          <Text style={s.kicker}>How you two show up</Text>
          <Text style={s.names}>{r.A} <Text style={s.amp}>&</Text> {r.B}</Text>
          <Text style={s.lede}>{r.headline}</Text>
          <Divider style={{ width: 160, alignSelf: "center" }} />
        </View>
      </FadeIn>

      <FadeIn delay={next()}>
        <View style={s.card}>
          <Text style={s.secTitle}>At a glance</Text>
          {r.areas.map((a, j) => (
            <View key={a.id} style={s.barRow}>
              <View style={s.barHead}>
                <Text style={s.barLabel}>{a.title}</Text>
                <Text style={[s.verdict, { color: VERDICT_COLOR[a.verdict] }]}>{a.verdict}</Text>
              </View>
              <GrowBar pct={a.score} delay={450 + j * 80} color={a.verdict === "Needs work" ? C.garnet : C.rose} />
            </View>
          ))}
        </View>
      </FadeIn>

      <FadeIn delay={next()}>
        <BeyondCard a={pa} b={pb} stars={stars} />
      </FadeIn>

      {r.areas.map((a) => (
        <FadeIn key={a.id} delay={next()}>
          <View style={s.card}>
            <View style={s.secHead}>
              <Text style={s.secTitle}>{a.title}</Text>
              <Text style={[s.tag, { color: VERDICT_COLOR[a.verdict], borderColor: tint(VERDICT_COLOR[a.verdict], 0.45) }]}>{a.verdict}</Text>
            </View>
            {a.story.map((p) => <Text key={p} style={s.body}>{p}</Text>)}
            {a.links.length > 0 && (
              <View style={s.links}>
                <Text style={s.label}>In your charts</Text>
                {a.links.map((l) => <Text key={l} style={s.link}>{l}</Text>)}
              </View>
            )}
            <View style={s.todo}>
              <Text style={s.label}>What to do</Text>
              {a.todo.map((x, j) => (
                <Text key={j} style={s.body}><Text style={s.who}>{x.who}: </Text>{x.text}</Text>
              ))}
            </View>
          </View>
        </FadeIn>
      ))}

      {comp ? (
        <>
          <FadeIn delay={next()}>
            <View style={s.card}>
              <Text style={s.secTitle}>Real-life scenarios</Text>
              <Rows rows={scenarios(comp)} />
            </View>
          </FadeIn>
          <FadeIn delay={next()}>
            <FlagsCard c={comp} />
          </FadeIn>
        </>
      ) : null}

      <FadeIn delay={next()}>
        {comp ? <IntimacyCard c={comp} b={pb} /> : null}
      </FadeIn>

      <FadeIn delay={next()}>
        {caveats.map((x) => <Text key={x} style={s.caveat}>{x}</Text>)}
        <Text style={s.caveat}>For entertainment and reflection. Real people are more than their charts.</Text>
      </FadeIn>
    </View>
  );
}

function FlagsCard({ c }: { c: Compatibility }) {
  const f = flags(c), b = bottomLine(c);
  return (
    <View style={s.card}>
      <Text style={s.secTitle}>Green and red flags</Text>
      <Text style={[s.label, { color: C.good }]}>Green flags</Text>
      {f.green.map((t) => <Text key={t} style={s.body}>· {t}</Text>)}
      <Text style={[s.label, { color: C.garnet }]}>Red flags</Text>
      {f.red.map((t) => <Text key={t} style={s.body}>· {t}</Text>)}
      <View style={s.todo}>
        <Text style={s.label}>The bottom line</Text>
        <Text style={s.body}>{b.verdict}</Text>
        <Text style={s.small}>Strongest: {b.strongest}. Weakest: {b.weakest}.</Text>
        <Text style={s.body}>{b.tip}</Text>
      </View>
    </View>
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
  hero: { alignItems: "center", gap: 8, paddingVertical: 8 },
  kicker: { color: C.mute, fontSize: 12, letterSpacing: 2, textTransform: "uppercase" },
  names: { color: C.gold, fontSize: 28, fontFamily: F.displayBold, textAlign: "center" },
  amp: { color: C.garnet },
  lede: { color: C.ink, fontSize: 19, lineHeight: 25, fontFamily: F.serif, textAlign: "center", paddingHorizontal: 6 },
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  secHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  secTitle: { color: C.rose, fontSize: 16, fontFamily: F.display, letterSpacing: 1, flexShrink: 1 },
  body: { color: C.ink, fontSize: 15, lineHeight: 22 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19 },
  label: { color: C.gold, fontSize: 12, fontFamily: F.display, letterSpacing: 1.5 },
  links: { gap: 6, borderLeftColor: C.cardEdge, borderLeftWidth: 2, paddingLeft: 12 },
  link: { color: C.mute, fontSize: 14, lineHeight: 20, fontStyle: "italic" },
  todo: { gap: 6, backgroundColor: tint(C.emerald, 0.28), borderRadius: 12, padding: 12 },
  who: { color: C.gold, fontWeight: "700" },
  tag: { fontSize: 11, borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, overflow: "hidden" },
  barRow: { gap: 4 },
  barHead: { flexDirection: "row", justifyContent: "space-between" },
  barLabel: { color: C.ink, fontSize: 15 },
  verdict: { fontSize: 13 },
  locked: { borderStyle: "dashed", borderColor: C.gold },
  lockTitle: { color: C.gold, fontSize: 16, fontFamily: F.display },
  caveat: { color: C.mute, fontSize: 12, textAlign: "center", marginTop: 4 },
});
