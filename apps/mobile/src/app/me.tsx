// Know yourself: your own chart, your witch type, today's card.
import { useEffect, useState, type ReactNode } from "react";
import { Animated, Easing, Keyboard, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { profile, type Element, type Profile } from "@kissmet/engine";
import { emptyPerson, PersonForm, personValid, type PersonDraft } from "@/components/PersonForm";
import { afterPaint, FadeIn, GrowBar, PressableScale, SkeletonCard, Starfield, success, thud, useReducedMotion } from "@/components/motion";
import { Divider, Inlay, Rosette } from "@/components/Ornament";
import { getMe, goToThem, setMe, toPerson } from "@/lib/pair";
import { cardOfTheDay, type Card } from "@/lib/tarot";
import { C, F } from "@/lib/theme";

const SIGN: Record<string, string> = {
  Aries: "first in, bold, impatient", Taurus: "steady, sensual, stubborn", Gemini: "curious, quick, restless",
  Cancer: "protective, moody, loyal", Leo: "warm, proud, wants to be adored", Virgo: "precise, helpful, self-critical",
  Libra: "charming, fair, hates conflict", Scorpio: "intense, private, all or nothing", Sagittarius: "free, honest, always moving",
  Capricorn: "ambitious, patient, guarded", Aquarius: "original, detached, loyal to ideas", Pisces: "dreamy, kind, absorbs everything",
};
const PATH: Record<number, string> = {
  1: "The leader. Starts things, hates being told what to do.", 2: "The partner. Reads people, keeps the peace.",
  3: "The voice. Charm, ideas, needs an audience.", 4: "The builder. Loyal, practical, slow to trust.",
  5: "The wanderer. Needs freedom and new stories.", 6: "The carer. Home, family, holds everyone together.",
  7: "The seeker. Thinks deep, needs time alone.", 8: "The power. Ambition, money, control.",
  9: "The old soul. Gives a lot, lets go hard.", 11: "Master 11, the intuitive. Feels what others miss.",
  22: "Master 22, the master builder. Big plans made real.", 33: "Master 33, the teacher. Love as service.",
};
const ELEMENT_GLYPH: Record<Element, string> = { fire: "🜂", water: "🜄", air: "🜁", earth: "🜃" };
const ELEMENTS: Element[] = ["fire", "water", "air", "earth"];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const today = () => new Intl.DateTimeFormat("en-CA").format(new Date());

export default function Me() {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<PersonDraft>(() => getMe() ?? emptyPerson());
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(() => getMe() !== null);
  const [p, setP] = useState<Profile | null>(null);
  const [kb, setKb] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => setKb(e.endCoordinates.height));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKb(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  // Read the chart after paint, holding the moment for about a second.
  useEffect(() => {
    if (!busy) return;
    const started = Date.now();
    let t: ReturnType<typeof setTimeout> | undefined;
    const cancel = afterPaint(() => {
      const person = toPerson(draft);
      const result = profile(person.name, person.birth);
      t = setTimeout(() => { success(); setP(result); setBusy(false); }, Math.max(0, 1300 - (Date.now() - started)));
    }, 100);
    return () => { cancel(); if (t) clearTimeout(t); };
  }, [busy, draft]);

  const submit = () => {
    if (!personValid(draft)) { setTried(true); return; }
    Keyboard.dismiss();
    thud();
    setMe(draft);
    setBusy(true);
  };

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={34} />
      <ScrollView
        contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 + kb }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.topBar}>
          <PressableScale onPress={() => router.back()} style={s.back} accessibilityLabel="Back">
            <Text style={s.backText}>‹</Text>
          </PressableScale>
          <Text style={s.topTitle}>Know yourself</Text>
          <View style={s.back} />
        </View>

        {p ? (
          <Reveal p={p} onEdit={() => setP(null)} />
        ) : busy ? (
          <View style={{ gap: 14 }}>
            <View style={s.center}><Rosette size={150} opacity={0.5} /><Text style={s.incant}>Reading your stars…</Text></View>
            <SkeletonCard lines={3} />
            <SkeletonCard lines={4} />
          </View>
        ) : (
          <FadeIn>
            <Text style={s.h1}>Who are you, really?</Text>
            <Text style={s.lede}>Your chart, your witch type and today’s card. Your exact birth time unlocks your rising sign.</Text>
            <PersonForm value={draft} onChange={setDraft} showErrors={tried} namePlaceholder="e.g. Ember" />
            {tried && <Text style={s.err}>Add a codename, a valid birth date and a city to continue.</Text>}
            <PressableScale onPress={submit} style={[s.cta, { marginTop: 16 }]} accessibilityLabel="Read me">
              <Text style={s.ctaText}>Read me</Text>
            </PressableScale>
          </FadeIn>
        )}
      </ScrollView>
    </View>
  );
}

function Reveal({ p, onEdit }: { p: Profile; onEdit: () => void }) {
  const total = Object.values(p.elements).reduce((a, b) => a + b, 0) || 1;
  const card = cardOfTheDay(p.chart.birth.input.date, today());
  let i = 0;
  const next = () => 500 + 130 * i++;
  const light = p.witch.light === "day" ? "Born by daylight" : p.witch.light === "night" ? "Born by night" : "Add a birth time to see your light";

  return (
    <View style={{ gap: 14 }}>
      <FadeIn>
        <View style={s.hero}>
          <View style={s.heroRosette}><Rosette size={250} opacity={0.35} /></View>
          <Text style={s.glyph}>{ELEMENT_GLYPH[p.witch.element]}</Text>
          <Text style={s.kicker}>{p.name}, you are</Text>
          <Text style={s.title}>{p.witch.title}</Text>
          <Text style={s.incant}>{cap(p.witch.element)} witch · {light}</Text>
        </View>
      </FadeIn>

      <Section title="Your power" delay={next()}><Text style={s.body}>{p.witch.power}</Text></Section>
      <Section title="Your shadow" delay={next()}><Text style={s.body}>{p.witch.shadow}</Text></Section>
      <Section title="Work on this" delay={next()}><Text style={s.body}>{p.witch.practice}</Text></Section>

      <FadeIn delay={next()}><TarotCard card={card} delay={next() + 200} /></FadeIn>

      <Section title="Your big three" delay={next()}>
        <Row k="☉ Sun" v={p.bigThree.sun} note={`Who you are: ${SIGN[p.bigThree.sun]}`} />
        <Row k="☾ Moon" v={p.bigThree.moon} note={`How you feel: ${SIGN[p.bigThree.moon]}`} />
        {p.bigThree.rising
          ? <Row k="↑ Rising" v={p.bigThree.rising} note={`How you come across: ${SIGN[p.bigThree.rising]}`} />
          : <Text style={s.small}>Add your birth time for your rising sign.</Text>}
      </Section>

      <Section title="Your elements" delay={next()}>
        {ELEMENTS.map((e, j) => (
          <View key={e} style={{ gap: 4 }}>
            <View style={s.line}><Text style={s.body}>{ELEMENT_GLYPH[e]}  {cap(e)}</Text><Text style={s.small}>{Math.round((p.elements[e] / total) * 100)}%</Text></View>
            <GrowBar pct={(p.elements[e] / total) * 100} delay={1400 + j * 90} color={e === p.dominantElement ? C.rose : C.violet} />
          </View>
        ))}
        <Text style={s.small}>
          Mostly {p.dominantElement}, {p.modality} by nature{p.missingElement ? `. No ${p.missingElement} at all: you may look for it in other people.` : "."}
        </Text>
      </Section>

      <Section title="Vedic moon" delay={next()}>
        <Text style={s.body}>{p.vedic.nakshatra} nakshatra, pada {p.vedic.pada}</Text>
        <Text style={s.small}>Moon sign {p.vedic.rashi} · {p.vedic.gana} gana{p.vedic.manglik ? " · Manglik" : ""}</Text>
      </Section>

      <Section title="Chinese chart" delay={next()}>
        <Text style={s.body}>{p.bazi.yin ? "Yin" : "Yang"} {cap(p.bazi.dayElement)} day master ({p.bazi.dayMaster}), year of the {p.bazi.animal}</Text>
        <Text style={s.small}>Strongest element {p.bazi.strongest}, weakest {p.bazi.weakest}.</Text>
      </Section>

      <Section title={`Life path ${p.lifePath}`} delay={next()}><Text style={s.body}>{PATH[p.lifePath]}</Text></Section>

      <FadeIn delay={next()} style={{ gap: 10 }}>
        <PressableScale onPress={() => { goToThem(); router.back(); }} style={s.cta} accessibilityLabel="Read a match with someone">
          <Text style={s.ctaText}>Read a match with someone</Text>
        </PressableScale>
        <PressableScale onPress={onEdit} style={s.ghost} accessibilityLabel="Edit my details">
          <Text style={s.ghostText}>Edit my details</Text>
        </PressableScale>
        {p.caveats.map((x) => <Text key={x} style={s.caveat}>{x}</Text>)}
        <Text style={s.caveat}>For entertainment and reflection.</Text>
      </FadeIn>
    </View>
  );
}

/** Today's card turns over like a real card. */
function TarotCard({ card, delay }: { card: Card; delay: number }) {
  const [flip] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  useEffect(() => {
    Animated.timing(flip, { toValue: 1, duration: reduced ? 1 : 900, delay: reduced ? 0 : delay, easing: Easing.out(Easing.back(1.2)), useNativeDriver: true }).start();
  }, [flip, delay, reduced]);
  const backRot = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["0deg", "90deg", "90deg"] });
  const faceRot = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["-90deg", "-90deg", "0deg"] });
  return (
    <View style={s.tarotWrap} accessible accessibilityLabel={`Today's card: ${card.name}. ${card.meaning}`}>
      <Text style={s.kicker}>Today’s card</Text>
      <View style={s.tarotStage}>
        <Animated.View style={[s.tarot, s.tarotBack, { transform: [{ perspective: 800 }, { rotateY: backRot }] }]}>
          <Rosette size={90} opacity={0.8} />
        </Animated.View>
        <Animated.View style={[s.tarot, { transform: [{ perspective: 800 }, { rotateY: faceRot }] }]}>
          <Text style={s.tarotN}>{card.n}</Text>
          <Text style={s.tarotGlyph}>{card.glyph}</Text>
          <Text style={s.tarotName}>{card.name}</Text>
        </Animated.View>
      </View>
      <Divider />
      <Text style={[s.body, { textAlign: "center" }]}>{card.meaning}</Text>
    </View>
  );
}

function Section({ title, delay, children }: { title: string; delay: number; children: ReactNode }) {
  return (
    <FadeIn delay={delay}>
      <View style={s.card}>
        <Text style={s.secTitle}>{title}</Text>
        {children}
      </View>
    </FadeIn>
  );
}

function Row({ k, v, note }: { k: string; v: string; note: string }) {
  return (
    <View style={{ gap: 2, marginBottom: 4 }}>
      <View style={s.line}><Text style={s.small}>{k}</Text><Text style={s.sign}>{v}</Text></View>
      <Text style={s.small}>{note}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 16, flexGrow: 1 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 2 },
  center: { alignItems: "center", gap: 10, paddingVertical: 8 },
  h1: { color: C.ink, fontSize: 28, fontFamily: F.displayBold },
  lede: { color: C.mute, fontSize: 18, lineHeight: 24, fontFamily: F.serif, marginTop: 6, marginBottom: 16 },
  err: { color: C.warn, fontSize: 14, marginTop: 12 },
  hero: { alignItems: "center", paddingVertical: 28, gap: 6 },
  heroRosette: { position: "absolute", top: -10 },
  glyph: { color: C.gold, fontSize: 44 },
  kicker: { color: C.mute, fontSize: 12, fontFamily: F.display, letterSpacing: 3, textTransform: "uppercase", textAlign: "center" },
  title: { color: C.gold, fontSize: 30, fontFamily: F.displayBold, textAlign: "center" },
  incant: { color: C.ink, fontSize: 18, fontFamily: F.serif, textAlign: "center" },
  card: { backgroundColor: "rgba(21,19,27,0.92)", borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 8 },
  secTitle: { color: C.rose, fontSize: 15, fontFamily: F.display, letterSpacing: 1 },
  body: { color: C.ink, fontSize: 15, lineHeight: 22 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19 },
  sign: { color: C.ink, fontSize: 16, fontFamily: F.display },
  line: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  tarotWrap: { backgroundColor: "rgba(21,19,27,0.92)", borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  tarotStage: { height: 200, alignItems: "center", justifyContent: "center" },
  tarot: { position: "absolute", width: 120, height: 190, borderRadius: 10, borderWidth: 1.5, borderColor: C.rose, backgroundColor: "#100e15", alignItems: "center", justifyContent: "space-between", paddingVertical: 14, backfaceVisibility: "hidden" },
  tarotBack: { justifyContent: "center", backgroundColor: C.blue },
  tarotN: { color: C.rose, fontSize: 13, fontFamily: F.display },
  tarotGlyph: { color: C.gold, fontSize: 46 },
  tarotName: { color: C.ink, fontSize: 12, fontFamily: F.display, textAlign: "center", paddingHorizontal: 6 },
  cta: { backgroundColor: C.rose, borderRadius: 16, paddingVertical: 17, alignItems: "center" },
  ctaText: { color: C.onAccent, fontSize: 16, fontFamily: F.displayBold, letterSpacing: 1 },
  ghost: { borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, paddingVertical: 15, alignItems: "center" },
  ghostText: { color: C.ink, fontSize: 15, fontFamily: F.display },
  caveat: { color: C.mute, fontSize: 12, textAlign: "center", marginTop: 4 },
});
