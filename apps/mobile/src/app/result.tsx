import { useEffect, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  bestDates, compatibility, dailyFacts, digest,
  type Compatibility, type DailyFacts, type Digest, type GoodDate, type Person, type ReadingName,
} from "@kissmet/engine";
import { MergingCircles } from "@/components/MergingCircles";
import { afterPaint, FadeIn, GrowBar, PressableScale, SkeletonCard, Starfield, success, SoundToggle } from "@/components/motion";
import { Orbit } from "@/components/Orbit";
import { Inlay } from "@/components/Ornament";
import { MOOD } from "@/lib/moods";
import { BeyondCard } from "@/components/BeyondCard";
import { ChatLink } from "@/components/ChatLink";
import { findProfile } from "@/lib/beyond";
import { bloodText, numerologyText, witchMatch } from "@/lib/extras";
import { useProfiles, type SavedProfile } from "@/lib/profiles";
import { getPair } from "@/lib/pair";
import { C, verdict, F, tint } from "@/lib/theme";
import { impress, luckyCharm } from "@/lib/advice";
import { Rows } from "@/components/Ui";
import { numMatchRows } from "@/lib/systems";

const profileRoute = (p: SavedProfile) => ({ pathname: "/me" as const, params: p.isMe ? {} : { id: p.id } });

const READINGS: [ReadingName, string][] = [
  ["chemistry", "Chemistry"],
  ["soulmate", "Soulmate"],
  ["marriagePotential", "Marriage potential"],
  ["karmicBond", "Karmic bond"],
  ["luckyCharm", "Lucky charm"],
];

const STATUS = [
  "Plotting both birth charts",
  "Measuring the angles between your planets",
  "Counting the 36 gunas",
  "Casting the four pillars",
  "Adding up your numbers",
];
const MIN_READING_MS = 1800;

const localToday = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
const prettyDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

interface Reading { c: Compatibility; d: Digest; facts: DailyFacts; dates: GoodDate[] }

export default function Result() {
  const insets = useSafeAreaInsets();
  const [pair] = useState(getPair);
  const [reading, setReading] = useState<Reading | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState(0);

  // Cycle the status line while the engine works.
  useEffect(() => {
    if (reading) return;
    const id = setInterval(() => setStatus((i) => (i + 1) % STATUS.length), MIN_READING_MS / STATUS.length);
    return () => clearInterval(id);
  }, [reading]);

  // Compute after the screen has painted, and hold the reading moment briefly.
  useEffect(() => {
    if (!pair) return;
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cancel = afterPaint(() => {
      try {
        const c = compatibility(pair.a, pair.b);
        const tz = pair.a.birth.tz;
        const today = localToday(tz);
        const [y, m] = today.split("-").map(Number);
        const result: Reading = {
          c, d: digest(c),
          facts: dailyFacts(c.B.chart, today, tz),
          dates: bestDates(c.A.chart, c.B.chart, y, m, tz, 3, today),
        };
        timer = setTimeout(() => { success(); setReading(result); }, Math.max(0, MIN_READING_MS - (Date.now() - started)));
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    }, 120);
    return () => { cancel(); if (timer) clearTimeout(timer); };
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
          <Text style={s.topTitle}>{pair.a.name} + {pair.b.name}</Text>
          <SoundToggle style={s.back} />
        </View>

        {error ? (
          <View style={s.card}>
            <Text style={s.secTitle}>Something went wrong</Text>
            <Text style={s.body}>We couldn’t read this pair. Check the dates and try again.</Text>
            <Text style={s.small}>{error}</Text>
          </View>
        ) : !reading ? (
          <View style={{ gap: 14 }}>
            <View style={s.reading}>
              <Orbit size={150} speed={2600} />
              <FadeIn key={status} from={6}><Text style={s.status}>{STATUS[status]}…</Text></FadeIn>
            </View>
            <SkeletonCard lines={5} />
            <SkeletonCard lines={2} />
            <SkeletonCard lines={3} />
          </View>
        ) : (
          <Revealed r={reading} a={pair.a} b={pair.b} />
        )}
      </ScrollView>
    </View>
  );
}

function Revealed({ r, a, b }: { r: Reading; a: Person; b: Person }) {
  const { c, d, facts, dates } = r;
  const v = c.systems.vedic, z = c.systems.bazi;
  const { profiles } = useProfiles();
  const pa = findProfile(profiles, a.name, a.birth.date);
  const pb = findProfile(profiles.filter((p) => p.id !== pa?.id), b.name, b.birth.date);
  const wm = pa?.quiz && pb?.quiz ? witchMatch(c.A.name, c.B.name, pa.quiz, pb.quiz) : null;
  const num = numerologyText(c.A.name, c.B.name, c.systems.numerology);
  let i = 0;
  const next = () => 900 + 140 * i++; // stagger after the circles merge

  return (
    <View style={{ gap: 14 }}>
      <MergingCircles a={c.A.name} b={c.B.name} score={c.overall} />
      <FadeIn delay={1100}><Text style={s.verdict}>{verdict(c.overall)}</Text></FadeIn>
      <FadeIn delay={1250}>
        <PressableScale onPress={() => router.push("/ask")} style={s.ask} accessibilityLabel={`Ask about ${c.B.name}`}>
          <Text style={s.askText}>Ask about {c.B.name}</Text>
          <Text style={s.askSub}>Will they cause trouble? Can I trust them? Instant answers.</Text>
        </PressableScale>
        <PressableScale
          onPress={() => router.push({ pathname: "/tarot", params: { spread: "bond", them: c.B.name } })}
          style={s.tarotLink}
          accessibilityLabel={`Pull tarot cards for you and ${c.B.name}`}
        >
          <Text style={s.tarotLinkText}>✦ Pull three cards for you two</Text>
        </PressableScale>
        <PressableScale onPress={() => router.push("/synastry")} style={s.synLink} accessibilityLabel="Read your full synastry">
          <Text style={s.tarotLinkText}>☊ Read your full synastry</Text>
        </PressableScale>
        <PressableScale onPress={() => router.push("/share")} style={s.synLink} accessibilityLabel="Share your match card">
          <Text style={s.tarotLinkText}>↗ Share your match card</Text>
        </PressableScale>
        <ChatLink name={c.B.name} date={b.birth.date} />
      </FadeIn>

      <Section title="Five readings" delay={next()}>
        {READINGS.map(([k, label], j) => (
          <View key={k} style={s.barRow}>
            <View style={s.barHead}>
              <Text style={s.barLabel}>{label}</Text>
              <Text style={s.barNum}>{c.readings[k]}</Text>
            </View>
            <GrowBar pct={c.readings[k]} delay={1300 + j * 90} />
          </View>
        ))}
      </Section>

      <LuckyCharm c={c} delay={next()} />

      <Section title="Impress them first" delay={next()}>
        <Rows rows={impressRows(c)} />
      </Section>

      <Section title={`Today, ${c.B.name}`} delay={next()}>
        <Text style={s.body}>{MOOD[facts.mood]}</Text>
        <Text style={s.small}>Best time to message: {facts.talkWindow.label}</Text>
      </Section>

      <Section title="Best dates left this month" delay={next()}>
        {dates.length === 0 && <Text style={s.body}>Nothing stands out for the rest of this month.</Text>}
        {dates.map((g) => (
          <View key={g.date} style={s.line}>
            <Text style={s.body}>{prettyDate(g.date)}</Text>
            <Text style={s.small}>{g.why}</Text>
          </View>
        ))}
      </Section>

      <Section title="Western astrology" score={`${c.systems.western.score}`} delay={next()}>
        <BigThree name={c.A.name} b={d.bigThree.A} />
        <BigThree name={c.B.name} b={d.bigThree.B} />
        {d.topAspects.slice(0, 5).map((t) => <Text key={t} style={s.small}>· {t}</Text>)}
        <PressableScale onPress={() => router.push("/synastry")} style={s.inlineLink} accessibilityLabel="Full synastry">
          <Text style={s.inlineLinkText}>Every link, in plain words ›</Text>
        </PressableScale>
      </Section>

      <Section title="Vedic matching" score={`${v.total}/36`} delay={next()}>
        <Text style={s.small}>{c.A.name}: {d.vedic.moons.A}</Text>
        <Text style={s.small}>{c.B.name}: {d.vedic.moons.B}</Text>
        <View style={s.kootas}>
          {v.kootas.map((k) => (
            <View key={k.name} style={s.koota}>
              <Text style={s.kootaNum}>{k.points}<Text style={s.kootaMax}>/{k.max}</Text></Text>
              <Text style={s.kootaName}>{k.name}</Text>
            </View>
          ))}
        </View>
        {v.doshas.map((x) => <Text key={x} style={[s.small, { color: x.includes("cancelled") ? C.mute : C.warn }]}>{x}</Text>)}
      </Section>

      <Section title="BaZi" score={`${z.score}`} delay={next()}>
        <Text style={s.small}>Day masters: {d.bazi.dayMasters}</Text>
        <Text style={s.small}>Animals: {d.bazi.animals}</Text>
        {z.notes.map((n) => <Text key={n} style={s.small}>· {n}</Text>)}
      </Section>

      <Section title="Numerology" score={`${c.systems.numerology.score}`} delay={next()}>
        {num.lines.map((l) => <Text key={l} style={s.body}>{l}</Text>)}
        <Text style={s.small}>{num.relation}</Text>
        <Rows rows={numMatchRows(c.A.name, c.B.name, c.systems.numerology.A, c.systems.numerology.B)} />
      </Section>

      <Section title="Blood group" score={c.systems.blood !== undefined ? `${c.systems.blood}` : undefined} delay={next()}>
        {a.bloodGroup && b.bloodGroup && c.systems.blood !== undefined
          ? bloodText(c.A.name, c.B.name, a.bloodGroup, b.bloodGroup, c.systems.blood).map((l) => <Text key={l} style={s.body}>{l}</Text>)
          : (
            <>
              <Text style={s.small}>Add {!a.bloodGroup && !b.bloodGroup ? "both blood groups" : `${!a.bloodGroup ? c.A.name : c.B.name}'s blood group`} to see how your types fit.</Text>
              {(!a.bloodGroup ? pa : pb) ? (
                <PressableScale onPress={() => router.push(profileRoute(!a.bloodGroup ? pa! : pb!))} style={s.inlineLink} accessibilityLabel="Add blood group">
                  <Text style={s.inlineLinkText}>Add it ›</Text>
                </PressableScale>
              ) : null}
            </>
          )}
      </Section>

      <Section title="Witchy match" score={wm ? `${wm.score}` : undefined} delay={next()}>
        {wm ? wm.lines.map((l) => <Text key={l} style={s.body}>{l}</Text>) : (
          <>
            <Text style={s.small}>Take the witchy quiz for {!pa?.quiz && !pb?.quiz ? "both of you" : !pa?.quiz ? c.A.name : c.B.name} to see how your magic fits together.</Text>
            {(!pa?.quiz ? pa : pb) ? (
              <PressableScale onPress={() => router.push({ pathname: "/quiz", params: { id: (!pa?.quiz ? pa : pb)!.id } })} style={s.inlineLink} accessibilityLabel="Take the witchy quiz">
                <Text style={s.inlineLinkText}>Take the quiz ›</Text>
              </PressableScale>
            ) : <Text style={s.small}>Save both of you in Your people first.</Text>}
          </>
        )}
      </Section>

      <FadeIn delay={next()}>
        <BeyondCard a={a} b={b} stars={c.overall} />
      </FadeIn>

      <FadeIn delay={next()}>
        <PressableScale onPress={() => router.push("/report")} style={[s.card, s.reportCard]} accessibilityLabel="Open the full report: how you two show up">
          <Text style={s.lockTitle}>Full report: how you two show up</Text>
          <Text style={s.body}>Communication, conflict, dates, stress, long-term living and romance, each with what to do.</Text>
          <Text style={s.reportGo}>Read the full report ›</Text>
        </PressableScale>
      </FadeIn>

      <FadeIn delay={next()}>
        {c.caveats.map((x) => <Text key={x} style={s.caveat}>{x}</Text>)}
        <Text style={s.caveat}>For entertainment and reflection. Engine v{c.version}.</Text>
      </FadeIn>
    </View>
  );
}

function LuckyCharm({ c, delay }: { c: Compatibility; delay: number }) {
  const l = luckyCharm(c);
  return (
    <Section title={`Lucky charm: ${l.title}`} score={`${l.score}`} delay={delay}>
      <Text style={s.body}>{l.text}</Text>
      {([["Peace", l.peace], ["Prosperity", l.prosperity]] as const).map(([k, v], j) => (
        <View key={k} style={s.barRow}>
          <View style={s.barHead}><Text style={s.barLabel}>{k}</Text><Text style={s.barNum}>{v}</Text></View>
          <GrowBar pct={v} delay={delay + 200 + j * 90} color={v < 50 ? C.garnet : C.rose} />
        </View>
      ))}
      <Text style={s.small}>{l.tip}</Text>
    </Section>
  );
}

function impressRows(c: Compatibility) {
  const i = impress(c);
  return [
    { title: "Best first date", text: `${i.date}. ${i.why}` },
    { title: "A trip, when it's time", text: `${i.trip}. ${i.when}.` },
    { title: "What impresses them", text: i.impress },
    { title: "Skip", text: i.skip },
    { title: "Pace", text: i.pace },
  ];
}

function Section({ title, score, delay, children }: { title: string; score?: string; delay: number; children: ReactNode }) {
  return (
    <FadeIn delay={delay}>
      <View style={s.card}>
        <View style={s.secHead}>
          <Text style={s.secTitle}>{title}</Text>
          {score && <Text style={s.secScore}>{score}</Text>}
        </View>
        {children}
      </View>
    </FadeIn>
  );
}

function BigThree({ name, b }: { name: string; b: Record<string, string> }) {
  return (
    <Text style={s.body}>
      <Text style={{ fontWeight: "700" }}>{name}</Text>  ☉ {b.sun}  ☾ {b.moon}{b.rising ? `  ↑ ${b.rising}` : ""}
    </Text>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 16 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  reading: { alignItems: "center", gap: 12, paddingVertical: 12 },
  status: { color: C.ink, fontSize: 19, fontFamily: F.serif, textAlign: "center" },
  verdict: { color: C.gold, fontSize: 26, fontFamily: F.displayBold, textAlign: "center", marginBottom: 4 },
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 8 },
  secHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  secTitle: { color: C.rose, fontSize: 16, fontFamily: F.display, letterSpacing: 1 },
  secScore: { color: C.gold, fontSize: 18, fontFamily: F.displayBold },
  body: { color: C.ink, fontSize: 15, lineHeight: 21 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19 },
  line: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  barRow: { gap: 4 },
  barHead: { flexDirection: "row", justifyContent: "space-between" },
  barLabel: { color: C.ink, fontSize: 15 },
  barNum: { color: C.ink, fontSize: 15, fontFamily: F.display },
  kootas: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 4 },
  koota: { width: "22%", minWidth: 70, backgroundColor: C.bg, borderRadius: 10, paddingVertical: 8, alignItems: "center" },
  kootaNum: { color: C.ink, fontSize: 16, fontFamily: F.display },
  kootaMax: { color: C.mute, fontSize: 12, fontWeight: "400" },
  kootaName: { color: C.mute, fontSize: 11, textAlign: "center" },
  reportCard: { borderColor: C.gold },
  reportGo: { color: C.gold, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  lockTitle: { color: C.gold, fontSize: 16, fontFamily: F.display },
  ask: { borderColor: C.rose, borderWidth: 1, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16, alignItems: "center", backgroundColor: tint(C.rose, 0.08), gap: 4 },
  tarotLink: { alignSelf: "center", paddingVertical: 10, paddingHorizontal: 12, marginTop: 4 },
  synLink: { alignSelf: "center", paddingVertical: 6, paddingHorizontal: 12 },
  inlineLink: { alignSelf: "flex-start", paddingTop: 6 },
  inlineLinkText: { color: C.gold, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  tarotLinkText: { color: C.gold, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  askText: { color: C.gold, fontSize: 16, fontFamily: F.display, letterSpacing: 1 },
  askSub: { color: C.mute, fontSize: 12, textAlign: "center" },
  caveat: { color: C.mute, fontSize: 12, textAlign: "center", marginTop: 4 },
});
