// Palm reading for you (no id) or a saved person (?id=...). Guided questions
// are free and offline; a photo reading goes through the chat server.
// Only the reading is saved, never the photo.
import { useEffect, useState } from "react";
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type { Element } from "@kissmet/engine";
import { FadeIn, PressableScale, Shine, SoundToggle, Starfield, success, tap, thud, useReducedMotion } from "@/components/motion";
import { Divider, Inlay, Rosette } from "@/components/Ornament";
import { PalmDiagram } from "@/components/PalmDiagram";
import { CHAT_URL, ChatError, FREE_PER_DAY, readPalmPhoto, usedToday } from "@/lib/chat";
import { guidedReading, HAND, LINES, PALM_QUESTIONS, type PalmAnswers, type PalmReading, type SavedPalm } from "@/lib/palm";
import { getMeProfile, getProfile, savePalm, useProfiles } from "@/lib/profiles";
import { C, F } from "@/lib/theme";

type Phase = "intro" | "guided" | "photo" | "reading" | "result";
const ELEMENT_GLYPH: Record<Element, string> = { fire: "🜂", water: "🜄", air: "🜁", earth: "🜃" };
const today = () => new Intl.DateTimeFormat("en-CA").format(new Date());

export default function Palm() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { ready } = useProfiles();
  const saved = id ? getProfile(id) : getMeProfile();
  const [phase, setPhase] = useState<Phase>(() => (saved?.palm ? "result" : "intro"));
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<PalmAnswers>({});
  const [error, setError] = useState("");
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (phase !== "photo") return;
    let live = true;
    usedToday().then((n) => { if (live) setLeft(Math.max(0, FREE_PER_DAY - n)); });
    return () => { live = false; };
  }, [phase]);

  if (ready && !saved) return <Redirect href={id ? "/people" : "/me"} />;
  if (!saved) return <View style={s.root} />;

  const them = saved.isMe ? undefined : saved.draft.name;
  const finish = (reading: PalmReading, source: "guided" | "photo") => {
    savePalm(saved.id, { reading, source, taken: today() });
    success();
    setPhase("result");
  };

  const pick = (value: string) => {
    tap();
    const q = PALM_QUESTIONS[step];
    const next = { ...answers, [q.key]: value };
    setAnswers(next);
    if (step < PALM_QUESTIONS.length - 1) { setStep(step + 1); return; }
    setPhase("reading");
    setTimeout(() => finish(guidedReading(next), "guided"), 1500);
  };

  const photo = async (camera: boolean) => {
    setError("");
    try {
      if (camera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) { setError("Camera access is off. You can switch it on in Settings, or choose a photo instead."); return; }
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.9 };
      const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (res.canceled || !res.assets?.[0]) return;
      thud();
      setPhase("reading");
      // Shrink before sending: smaller upload, and the reader doesn't need more.
      const ref = await ImageManipulator.manipulate(res.assets[0].uri).resize({ width: 1024 }).renderAsync();
      const img = await ref.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
      if (!img.base64) throw new ChatError("Couldn't prepare that photo. Try another one.");
      finish(await readPalmPhoto(saved.draft.name, img.base64), "photo");
    } catch (e) {
      setError(e instanceof ChatError ? e.message : "Couldn't read that photo. Try another one.");
      setPhase("photo");
    }
  };

  const back = () => {
    if (phase === "guided" && step > 0) setStep(step - 1);
    else if (phase === "guided" || phase === "photo") setPhase(saved.palm ? "result" : "intro");
    else router.back();
  };
  const restart = () => { setAnswers({}); setStep(0); setError(""); setPhase("intro"); };

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={30} />
      <ScrollView contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }]}>
        <View style={s.topBar}>
          <PressableScale onPress={back} style={s.icon} accessibilityLabel="Back"><Text style={s.backText}>‹</Text></PressableScale>
          {phase === "guided" ? (
            <View style={s.dots} accessibilityLabel={`Question ${step + 1} of ${PALM_QUESTIONS.length}`}>
              {PALM_QUESTIONS.map((_, i) => <View key={i} style={[s.dot, i <= step && s.dotOn, i === step && s.dotNow]} />)}
            </View>
          ) : <Text style={s.topTitle}>{them ? `${them}'s palm` : "Your palm"}</Text>}
          <SoundToggle style={s.icon} />
        </View>

        {phase === "intro" && (
          <FadeIn key="intro" style={{ gap: 14 }}>
            <View style={s.center}>
              <PalmDiagram highlight="all" size={170} />
              <Text style={s.h1}>{them ? `Read ${them}'s palm` : "Read your palm"}</Text>
              <Text style={s.lede}>Four lines, one hand shape, and what they say about {them ?? "you"}.</Text>
            </View>
            <PressableScale onPress={() => { setStep(0); setPhase("guided"); }} style={[s.choice, s.choiceMain]} accessibilityLabel="Read it together, free">
              <Text style={s.choiceTitle}>Read it together</Text>
              <Text style={s.small}>Look at the hand and answer six quick questions. Free, works offline.</Text>
            </PressableScale>
            <PressableScale onPress={() => { setError(""); setPhase("photo"); }} style={s.choice} accessibilityLabel="Read a photo">
              <Text style={s.choiceTitle}>Read a photo</Text>
              <Text style={s.small}>
                {CHAT_URL ? "Snap the palm and the reader looks for you. Uses one of the day's free readings." : "Snap the palm and the reader looks for you. Switches on with the chat server."}
              </Text>
            </PressableScale>
            {them && <Text style={s.caveat}>Only read someone’s palm with their OK.</Text>}
          </FadeIn>
        )}

        {phase === "guided" && (() => {
          const q = PALM_QUESTIONS[step];
          const shapeQ = !q.line;
          return (
            <FadeIn key={`q${step}`} from={20} style={{ gap: 14 }}>
              <View style={s.center}><PalmDiagram highlight={q.line ?? null} size={140} /></View>
              <Text style={s.kicker}>Palm reading · {step + 1} of {PALM_QUESTIONS.length}</Text>
              <Text style={s.h2}>{q.ask(them)}</Text>
              <Text style={s.small}>{q.help}</Text>
              {q.options.map((o, j) => {
                const on = answers[q.key] === o.value;
                return (
                  <FadeIn key={o.value} delay={80 + j * 60}>
                    <PressableScale onPress={() => pick(o.value)} style={[s.option, on && s.optionOn]} accessibilityLabel={o.label} haptic={false}>
                      <Text style={s.optLabel}>{o.label}</Text>
                      {shapeQ && <Text style={s.small}>{o.meaning}</Text>}
                    </PressableScale>
                  </FadeIn>
                );
              })}
            </FadeIn>
          );
        })()}

        {phase === "photo" && (
          <FadeIn key="photo" style={{ gap: 14 }}>
            <View style={s.center}>
              <PalmDiagram highlight={null} size={140} />
              <Text style={s.h2}>Show me the palm</Text>
            </View>
            <View style={s.card}>
              <Text style={s.body}>✦ Use the hand {them ? "they write" : "you write"} with.</Text>
              <Text style={s.body}>✦ Palm open and flat, fingers together.</Text>
              <Text style={s.body}>✦ Good light, and fill the frame with the hand.</Text>
              <Text style={s.small}>The photo is read once and never saved. Only the reading stays on this phone.</Text>
            </View>
            {error ? <Text style={s.err}>{error}</Text> : null}
            {CHAT_URL ? (
              <>
                <PressableScale onPress={() => photo(true)} style={s.cta} disabled={left === 0} accessibilityLabel="Take a photo">
                  <Shine /><Text style={s.ctaText}>Take a photo</Text>
                </PressableScale>
                <PressableScale onPress={() => photo(false)} style={s.ghost} disabled={left === 0} accessibilityLabel="Choose a photo">
                  <Text style={s.ghostText}>Choose a photo</Text>
                </PressableScale>
                {left !== null && <Text style={s.caveat}>{left > 0 ? `${left} of ${FREE_PER_DAY} free readings left today.` : "No free readings left today. The guided reading is always free."}</Text>}
              </>
            ) : (
              <Text style={s.small}>Photo readings switch on once the chat server is set up. The guided reading works now.</Text>
            )}
            <PressableScale onPress={() => { setStep(0); setPhase("guided"); }} style={s.link} accessibilityLabel="Read it together instead">
              <Text style={s.linkText}>Read it together instead ›</Text>
            </PressableScale>
          </FadeIn>
        )}

        {phase === "reading" && (
          <View style={s.casting}>
            <Spinning />
            <Text style={s.incant}>Reading the lines…</Text>
          </View>
        )}

        {phase === "result" && saved.palm && <Result palm={saved.palm} them={them} onAgain={restart} />}
      </ScrollView>
    </View>
  );
}

function Result({ palm, them, onAgain }: { palm: SavedPalm; them?: string; onAgain: () => void }) {
  const r = palm.reading;
  const hand = HAND[r.shape];
  return (
    <View style={{ gap: 14 }}>
      <FadeIn>
        <View style={s.center}>
          <Text style={s.glyph}>{ELEMENT_GLYPH[r.shape]}</Text>
          <Text style={s.kicker}>{them ? `${them} has` : "You have"}</Text>
          <Text style={s.title}>{hand.title}</Text>
          <Text style={s.incant}>{r.verdict}</Text>
        </View>
      </FadeIn>
      <FadeIn delay={300}><View style={s.center}><PalmDiagram highlight="all" size={170} /></View></FadeIn>
      {LINES.map((l, i) => (
        <FadeIn key={l.key} delay={500 + i * 140}>
          <View style={s.card}>
            <Text style={s.secTitle}>{l.name}</Text>
            {r[l.key].seen ? <Text style={s.small}>{r[l.key].seen}</Text> : null}
            <Text style={s.body}>{r[l.key].meaning}</Text>
          </View>
        </FadeIn>
      ))}
      <FadeIn delay={500 + LINES.length * 140} style={{ gap: 12 }}>
        <View style={[s.card, s.tipCard]}>
          <Text style={s.secTitle}>Try this week</Text>
          <Text style={s.body}>{r.tip}</Text>
          <Divider />
          <Text style={s.small}>{palm.source === "photo" ? "Read from a photo" : "Read together"} on {palm.taken}.</Text>
        </View>
        <PressableScale onPress={onAgain} style={s.ghost} accessibilityLabel="Read again">
          <Text style={s.ghostText}>Read again</Text>
        </PressableScale>
        <Text style={s.caveat}>Palmistry is for fun and reflection. The life line is not about how long anyone lives.</Text>
      </FadeIn>
    </View>
  );
}

function Spinning() {
  const [v] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 2400, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v, reduced]);
  const rotate = v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  return <Animated.View style={{ transform: [{ rotate }] }}><Rosette size={180} opacity={0.7} /></Animated.View>;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 16, flexGrow: 1 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 2, flexShrink: 1 },
  dots: { flexDirection: "row", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.cardEdge },
  dotOn: { backgroundColor: C.rose },
  dotNow: { width: 24 },
  center: { alignItems: "center", gap: 8 },
  h1: { color: C.ink, fontSize: 26, fontFamily: F.displayBold, textAlign: "center" },
  h2: { color: C.ink, fontSize: 22, fontFamily: F.displayBold },
  lede: { color: C.mute, fontSize: 18, lineHeight: 24, fontFamily: F.serif, textAlign: "center" },
  kicker: { color: C.mute, fontSize: 12, fontFamily: F.display, letterSpacing: 2, textTransform: "uppercase" },
  glyph: { color: C.gold, fontSize: 44 },
  title: { color: C.gold, fontSize: 28, fontFamily: F.displayBold, textAlign: "center" },
  incant: { color: C.ink, fontSize: 19, fontFamily: F.serif, textAlign: "center" },
  choice: { backgroundColor: "rgba(21,19,27,0.92)", borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 4 },
  choiceMain: { borderColor: C.rose },
  choiceTitle: { color: C.gold, fontSize: 16, fontFamily: F.display, letterSpacing: 1 },
  option: { backgroundColor: "rgba(21,19,27,0.92)", borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, paddingVertical: 16, paddingHorizontal: 16, gap: 4 },
  optionOn: { borderColor: C.rose, backgroundColor: "rgba(212,175,98,0.12)" },
  optLabel: { color: C.ink, fontSize: 16, fontFamily: F.display },
  card: { backgroundColor: "rgba(21,19,27,0.92)", borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 6 },
  tipCard: { borderColor: C.rose },
  secTitle: { color: C.rose, fontSize: 15, fontFamily: F.display, letterSpacing: 1 },
  body: { color: C.ink, fontSize: 15, lineHeight: 22 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19 },
  err: { color: C.warn, fontSize: 14, lineHeight: 20 },
  casting: { alignItems: "center", justifyContent: "center", gap: 20, paddingTop: 90 },
  link: { alignSelf: "center", paddingVertical: 8, paddingHorizontal: 10 },
  linkText: { color: C.gold, fontSize: 14, fontFamily: F.display },
  cta: { backgroundColor: C.rose, borderRadius: 16, overflow: "hidden", paddingVertical: 17, alignItems: "center", paddingHorizontal: 12 },
  ctaText: { color: C.onAccent, fontSize: 15, fontFamily: F.displayBold, letterSpacing: 1, textAlign: "center" },
  ghost: { borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, paddingVertical: 15, alignItems: "center" },
  ghostText: { color: C.ink, fontSize: 15, fontFamily: F.display },
  caveat: { color: C.mute, fontSize: 12, textAlign: "center", marginTop: 4 },
});
