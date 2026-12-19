// Know yourself (no id) or know them (?id=saved person): chart, witch type,
// witchy analysis from the quiz, and today's card.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Keyboard, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { profile, type Element, type Profile } from "@kissmet/engine";
import { emptyPerson, PersonForm, personValid, type PersonDraft } from "@/components/PersonForm";
import { FadeIn, GrowBar, PressableScale, SkeletonCard, Starfield, success, thud, SoundToggle, Shine } from "@/components/motion";
import { TarotCard } from "@/components/TarotCard";
import { Divider, Inlay, Rosette } from "@/components/Ornament";
import { goToThem, toPerson } from "@/lib/pair";
import { getMeProfile, getProfile, saveProfile, useProfiles, type SavedProfile } from "@/lib/profiles";
import { cardOfTheDay, type Card } from "@/lib/tarot";
import { HAND } from "@/lib/palm";
import { FACE } from "@/lib/face";
import { mainElement, witchReading } from "@/lib/witch";
import { Rows } from "@/components/Ui";
import { isAdult } from "@/lib/rooms";
import { ADULT_ONLY, blueprint, SYSTEMS, toThem } from "@/lib/systems";
import { C, F, tint } from "@/lib/theme";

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
  const { id, add } = useLocalSearchParams<{ id?: string; add?: string }>();
  const { ready } = useProfiles();
  const adding = Boolean(add) && !id;
  const saved = id ? getProfile(id) : adding ? undefined : getMeProfile();
  const isMe = (!id && !adding) || Boolean(saved?.isMe);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<PersonDraft>(emptyPerson);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [kb, setKb] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => setKb(e.endCoordinates.height));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKb(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  // Hold the "reading" moment briefly after saving.
  useEffect(() => {
    if (!busy) return;
    const t = setTimeout(() => { success(); setBusy(false); }, 1300);
    return () => clearTimeout(t);
  }, [busy]);

  const draft = saved?.draft;
  const p = useMemo(() => {
    if (!draft) return null;
    const person = toPerson(draft);
    return profile(person.name, person.birth);
  }, [draft]);

  if (id && ready && !saved) return <Redirect href="/people" />;

  const startEdit = () => { setForm(saved?.draft ?? emptyPerson()); setTried(false); setEditing(true); };
  const submit = () => {
    if (!personValid(form)) { setTried(true); return; }
    Keyboard.dismiss();
    thud();
    const newId = saveProfile(form, { isMe, id: saved?.id });
    setEditing(false);
    setBusy(true);
    if (adding) router.setParams({ id: newId, add: "" });
  };

  const showForm = ready && (editing || !saved);
  const title = isMe ? "Know yourself" : `Know ${saved?.draft.name ?? "them"}`;

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={34} />
      <ScrollView
        contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 + kb }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.topBar}>
          <PressableScale onPress={() => (editing ? setEditing(false) : router.back())} style={s.back} accessibilityLabel="Back">
            <Text style={s.backText}>‹</Text>
          </PressableScale>
          <Text style={s.topTitle}>{title}</Text>
          <SoundToggle style={s.back} />
        </View>

        {showForm ? (
          <FadeIn>
            <Text style={s.h1}>{isMe ? "Who are you, really?" : "Their details"}</Text>
            <Text style={s.lede}>
              {isMe ? "Your chart, your witch type and today’s card." : "Saved on this phone only."} An exact birth time unlocks the rising sign.
            </Text>
            <PersonForm value={form} onChange={setForm} showErrors={tried} namePlaceholder="e.g. Ember" />
            {tried && <Text style={s.err}>Add a codename, a valid birth date and a city to continue.</Text>}
            <PressableScale onPress={submit} style={[s.cta, { marginTop: 16 }]} accessibilityLabel="Save and read">
              <Shine /><Text style={s.ctaText}>{isMe ? "Read me" : "Save and read"}</Text>
            </PressableScale>
          </FadeIn>
        ) : !ready || busy || !p || !saved ? (
          <View style={{ gap: 14 }}>
            <View style={s.center}><Rosette size={150} opacity={0.5} /><Text style={s.incant}>Reading the stars…</Text></View>
            <SkeletonCard lines={3} />
            <SkeletonCard lines={4} />
          </View>
        ) : (
          <Reveal p={p} saved={saved} isMe={isMe} onEdit={startEdit} />
        )}
      </ScrollView>
    </View>
  );
}

function Reveal({ p, saved, isMe, onEdit }: { p: Profile; saved: SavedProfile; isMe: boolean; onEdit: () => void }) {
  const total = Object.values(p.elements).reduce((a, b) => a + b, 0) || 1;
  const card = cardOfTheDay(p.chart.birth.input.date, today());
  const them = isMe ? undefined : p.name;
  const w = saved.quiz ? witchReading(p, saved.quiz, them) : null;
  let i = 0;
  const next = () => 500 + 130 * i++;
  const light = p.witch.light === "day" ? "Born by daylight" : p.witch.light === "night" ? "Born by night" : "Add a birth time to see the light";
  const openQuiz = () => router.push({ pathname: "/quiz", params: { id: saved.id } });
  const openDreams = () => router.push({ pathname: "/quiz", params: { id: saved.id, part: "dreams" } });

  return (
    <View style={{ gap: 14 }}>
      <FadeIn>
        <View style={s.hero}>
          <View style={s.heroRosette}><Rosette size={250} opacity={0.35} /></View>
          <Text style={s.glyph}>{ELEMENT_GLYPH[w ? mainElement(saved.quiz!) : p.witch.element]}</Text>
          <Text style={s.kicker}>{isMe ? `${p.name}, you are` : `${p.name} is`}</Text>
          <Text style={s.title}>{w ? w.title : p.witch.title}</Text>
          <Text style={s.incant}>{w ? p.witch.title : `${cap(p.witch.element)} witch`} · {light}</Text>
        </View>
      </FadeIn>

      {w ? (
        <FadeIn delay={next()}>
          <View style={[s.card, s.witchy]}>
            <Text style={s.secTitle}>Witchy analysis</Text>
            <Text style={s.body}>{w.blend}</Text>
            <Divider />
            {w.crafts.map((c) => (
              <View key={c.name} style={s.pair}>
                <Text style={s.label}>{c.name}</Text>
                <Text style={s.body}>{c.power}</Text>
              </View>
            ))}
            <Text style={s.label}>Power hour</Text>
            <Text style={s.body}>{w.hour}</Text>
            <Text style={s.label}>Right now</Text>
            <Text style={s.body}>{w.now}</Text>
            <Text style={s.label}>For the next few days</Text>
            {w.ritual.map((r, j) => <Text key={r} style={s.body}>{j + 1}. {r}</Text>)}
            <PressableScale onPress={openQuiz} style={s.link} accessibilityLabel="Retake the witchy quiz">
              <Text style={s.linkText}>Retake the quiz</Text>
            </PressableScale>
          </View>
        </FadeIn>
      ) : (
        <FadeIn delay={next()}>
          <PressableScale onPress={openQuiz} style={[s.card, s.invite]} accessibilityLabel="Take the witchy quiz">
            <Text style={s.secTitle}>Witchy analysis</Text>
            <Text style={s.body}>{isMe ? "Six quick questions, your chart and your dreams reveal your full witch type." : `Answer six questions about ${p.name} to reveal their full witch type and dreams.`}</Text>
            <Text style={s.linkText}>Take the quiz ›</Text>
          </PressableScale>
        </FadeIn>
      )}

      {w && (w.dream ? (
        <FadeIn delay={next()}>
          <View style={[s.card, s.dreamCard]}>
            <Text style={s.secTitle}>☾ Dream reading</Text>
            <Text style={s.body}>{w.dream.style}</Text>
            <Text style={s.label}>Dream hour</Text>
            <Text style={s.body}>{w.dream.hour}</Text>
            <Text style={s.label}>{isMe ? "How you dream" : "How they dream"}</Text>
            <Text style={s.body}>{w.dream.recall}</Text>
            {w.dream.themes.map((t) => (
              <View key={t.label} style={s.pair}>
                <Text style={s.label}>Lately: {t.label.toLowerCase()}</Text>
                <Text style={s.body}>{t.meaning}</Text>
              </View>
            ))}
            <Divider />
            <Text style={s.label}>Tonight</Text>
            <Text style={s.body}>{w.dream.ritual}</Text>
          </View>
        </FadeIn>
      ) : (
        <FadeIn delay={next()}>
          <PressableScale onPress={openDreams} style={[s.card, s.invite]} accessibilityLabel="Add the dream part of the quiz">
            <Text style={s.secTitle}>☾ Dream reading</Text>
            <Text style={s.body}>{isMe ? "Two more questions about your dreams: when they come, and what they mean." : `Two more questions about ${p.name}'s dreams.`}</Text>
            <Text style={s.linkText}>Add the dream part ›</Text>
          </PressableScale>
        </FadeIn>
      ))}

      <FadeIn delay={next()}>
        <PressableScale
          onPress={() => router.push({ pathname: "/palm", params: isMe ? {} : { id: saved.id } })}
          style={[s.card, saved.palm ? s.witchy : s.invite]}
          accessibilityLabel={saved.palm ? "Open the palm reading" : "Read the palm"}
        >
          <Text style={s.secTitle}>Palm reading</Text>
          {saved.palm ? (
            <>
              <Text style={s.label}>{HAND[saved.palm.reading.shape].title}</Text>
              <Text style={s.body}>{saved.palm.reading.verdict}</Text>
              <Text style={s.linkText}>See every line ›</Text>
            </>
          ) : (
            <>
              <Text style={s.body}>{isMe ? "Your hand shape and four lines: heart, head, life and fate." : `${p.name}'s hand shape and four lines, with their OK.`}</Text>
              <Text style={s.linkText}>Read {isMe ? "your" : "their"} palm ›</Text>
            </>
          )}
        </PressableScale>
      </FadeIn>

      <FadeIn delay={next()}>
        <PressableScale
          onPress={() => router.push({ pathname: "/face", params: isMe ? {} : { id: saved.id } })}
          style={[s.card, saved.face ? s.witchy : s.invite]}
          accessibilityLabel={saved.face ? "Open the face reading" : "Read the face"}
        >
          <Text style={s.secTitle}>Face reading</Text>
          {saved.face ? (
            <>
              <Text style={s.label}>{FACE[saved.face.reading.element].title}</Text>
              <Text style={s.body}>{saved.face.reading.verdict}</Text>
              <Text style={s.linkText}>See every feature ›</Text>
            </>
          ) : (
            <>
              <Text style={s.body}>{isMe ? "Chinese face reading: your face element and what your features say about you." : `${p.name}'s face element and features, answered by you, with their OK.`}</Text>
              <Text style={s.linkText}>Read {isMe ? "your" : "their"} face ›</Text>
            </>
          )}
        </PressableScale>
      </FadeIn>

      {isMe && (
        <FadeIn delay={next()}>
          <PressableScale onPress={() => router.push("/cycle")} style={[s.card, s.invite]} accessibilityLabel="Open your private cycle tracker">
            <Text style={s.secTitle}>Your cycle</Text>
            <Text style={s.body}>Track your period and see where you are in your cycle. Private: it stays on this phone and is never shown to a match.</Text>
            <Text style={s.linkText}>Open ›</Text>
          </PressableScale>
        </FadeIn>
      )}

      <Section title={isMe ? "Your power" : "Their power"} delay={next()}><Text style={s.body}>{p.witch.power}</Text></Section>
      <Section title={isMe ? "Your shadow" : "Their shadow"} delay={next()}><Text style={s.body}>{p.witch.shadow}</Text></Section>
      {isMe && <Section title="Work on this" delay={next()}><Text style={s.body}>{p.witch.practice}</Text></Section>}

      <FadeIn delay={next()}><DailyCard card={card} delay={next() + 200} /></FadeIn>

      <Section title="Big three" delay={next()}>
        <Row k="☉ Sun" v={p.bigThree.sun} note={`Core self: ${SIGN[p.bigThree.sun]}`} />
        <Row k="☾ Moon" v={p.bigThree.moon} note={`Feelings: ${SIGN[p.bigThree.moon]}`} />
        {p.bigThree.rising
          ? <Row k="↑ Rising" v={p.bigThree.rising} note={`First impression: ${SIGN[p.bigThree.rising]}`} />
          : <Text style={s.small}>Add a birth time for the rising sign.</Text>}
      </Section>

      <Section title="Elements" delay={next()}>
        {ELEMENTS.map((e, j) => (
          <View key={e} style={{ gap: 4 }}>
            <View style={s.line}><Text style={s.body}>{ELEMENT_GLYPH[e]}  {cap(e)}</Text><Text style={s.small}>{Math.round((p.elements[e] / total) * 100)}%</Text></View>
            <GrowBar pct={(p.elements[e] / total) * 100} delay={1400 + j * 90} color={e === p.dominantElement ? C.rose : C.garnet} />
          </View>
        ))}
        <Text style={s.small}>
          Mostly {p.dominantElement}, {p.modality} by nature{p.missingElement ? `. No ${p.missingElement} at all, so it gets sought in other people.` : "."}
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

      <Section title="Numerology" delay={next()}>
        <Text style={s.label}>Life path {p.lifePath}</Text>
        <Text style={s.body}>{PATH[p.lifePath]}</Text>
      </Section>

      <Section title="Love blueprint" delay={next()}>
        <Rows rows={blueprint(p).map((r) => (isMe ? r : { title: toThem(r.title), text: toThem(r.text) }))} />
      </Section>

      <FadeIn delay={next()}>
        <View style={s.card}>
          <Text style={s.secTitle}>Detailed readings</Text>
          <Text style={s.small}>Every system on its own page{isMe && isAdult(saved.draft.date) ? ", including sex & intimacy and libido, which only you can see" : ""}.</Text>
          <View style={s.chips}>
            {SYSTEMS.filter(([k]) => !ADULT_ONLY.has(k) || (isMe && isAdult(saved.draft.date))).map(([k, label]) => (
              <PressableScale
                key={k}
                onPress={() => router.push({ pathname: "/system", params: isMe ? { k } : { k, id: saved.id } })}
                style={s.chip}
                accessibilityLabel={label}
              >
                <Text style={s.chipText}>{label}</Text>
              </PressableScale>
            ))}
          </View>
        </View>
      </FadeIn>

      <FadeIn delay={next()} style={{ gap: 10 }}>
        <PressableScale
          onPress={() => { goToThem(isMe ? undefined : saved.draft); router.dismissTo("/"); }}
          style={s.cta}
          accessibilityLabel={isMe ? "Read a match with someone" : `Read a match with ${p.name}`}
        >
          <Shine /><Text style={s.ctaText}>{isMe ? "Read a match with someone" : `Read a match with ${p.name}`}</Text>
        </PressableScale>
        <PressableScale onPress={onEdit} style={s.ghost} accessibilityLabel="Edit details">
          <Text style={s.ghostText}>Edit details</Text>
        </PressableScale>
        {p.caveats.map((x) => <Text key={x} style={s.caveat}>{x}</Text>)}
        <Text style={s.caveat}>For entertainment and reflection.</Text>
      </FadeIn>
    </View>
  );
}

/** Today's card turns over like a real card, then offers a full spread. */
function DailyCard({ card, delay }: { card: Card; delay: number }) {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setUp(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return (
    <View style={[s.card, { gap: 10, alignItems: "stretch" }]}>
      <Text style={s.kicker}>Today’s card</Text>
      <View style={s.tarotStage}><TarotCard card={card} up={up} /></View>
      <Divider />
      <Text style={[s.body, { textAlign: "center" }]}>{card.meaning}</Text>
      <PressableScale onPress={() => router.push("/tarot")} style={[s.link, { alignSelf: "center" }]} accessibilityLabel="Pull a full spread">
        <Text style={s.linkText}>Pull a full spread ›</Text>
      </PressableScale>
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
  pair: { gap: 8 },
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 16, flexGrow: 1 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 2, flexShrink: 1 },
  center: { alignItems: "center", gap: 10, paddingVertical: 8 },
  h1: { color: C.ink, fontSize: 28, fontFamily: F.displayBold },
  lede: { color: C.mute, fontSize: 18, lineHeight: 24, fontFamily: F.serif, marginTop: 6, marginBottom: 16 },
  err: { color: C.warn, fontSize: 14, marginTop: 12 },
  hero: { alignItems: "center", paddingVertical: 28, gap: 6 },
  heroRosette: { position: "absolute", top: -10 },
  glyph: { color: C.gold, fontSize: 44 },
  kicker: { color: C.mute, fontSize: 12, fontFamily: F.display, letterSpacing: 3, textTransform: "uppercase", textAlign: "center" },
  title: { color: C.gold, fontSize: 28, fontFamily: F.displayBold, textAlign: "center" },
  incant: { color: C.ink, fontSize: 18, fontFamily: F.serif, textAlign: "center" },
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 8 },
  witchy: { borderColor: C.rose },
  dreamCard: { borderColor: C.garnet, backgroundColor: tint(C.garnet, 0.12) },
  invite: { borderColor: C.rose, borderStyle: "dashed" },
  secTitle: { color: C.rose, fontSize: 15, fontFamily: F.display, letterSpacing: 1 },
  label: { color: C.gold, fontSize: 13, fontFamily: F.display, marginTop: 4 },
  body: { color: C.ink, fontSize: 15, lineHeight: 22 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19 },
  sign: { color: C.ink, fontSize: 16, fontFamily: F.display },
  line: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  link: { alignSelf: "flex-start", paddingVertical: 6 },
  linkText: { color: C.gold, fontSize: 14, fontFamily: F.display },
  tarotStage: { height: 200, alignItems: "center", justifyContent: "center" },
  cta: { backgroundColor: C.rose, borderRadius: 16, overflow: "hidden", paddingVertical: 17, alignItems: "center", paddingHorizontal: 12 },
  ctaText: { color: C.onAccent, fontSize: 15, fontFamily: F.displayBold, letterSpacing: 1, textAlign: "center" },
  ghost: { borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, paddingVertical: 15, alignItems: "center" },
  ghostText: { color: C.ink, fontSize: 15, fontFamily: F.display },
  caveat: { color: C.mute, fontSize: 12, textAlign: "center", marginTop: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  chip: { borderColor: C.cardEdge, borderWidth: 1, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: tint(C.bg, 0.6) },
  chipText: { color: C.gold, fontSize: 13, fontFamily: F.display },
});
