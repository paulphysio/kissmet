// Face reading for you (no id) or a saved person (?id=...).
// Guided questions for anyone (with their OK); a selfie reading only on your
// own profile. The selfie is read once by the chat server and never saved.
import { useEffect, useState } from "react";
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FadeIn, PressableScale, Shine, SoundToggle, Starfield, success, tap, thud, useReducedMotion } from "@/components/motion";
import { Divider, Inlay, Rosette } from "@/components/Ornament";
import { FaceDiagram } from "@/components/FaceDiagram";
import { CHAT_URL, ChatError, FREE_PER_DAY, readFacePhoto, usedToday } from "@/lib/chat";
import { ELEMENT_GLYPH, FACE, FACE_QUESTIONS, FEATURES, guidedFaceReading, type FaceAnswers, type FaceReading, type SavedFace } from "@/lib/face";
import { getPhoto } from "@/lib/photo";
import { getMeProfile, getProfile, saveFace, useProfiles } from "@/lib/profiles";
import { C, F } from "@/lib/theme";

type Phase = "intro" | "guided" | "selfie" | "reading" | "result";
const today = () => new Intl.DateTimeFormat("en-CA").format(new Date());

export default function Face() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { ready } = useProfiles();
  const saved = id ? getProfile(id) : getMeProfile();
  const [phase, setPhase] = useState<Phase>(() => (saved?.face ? "result" : "intro"));
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<FaceAnswers>({});
  const [error, setError] = useState("");
  const [left, setLeft] = useState<number | null>(null);
  const [pending, setPending] = useState<FaceAnswers | null>(null);
  const savedId = saved?.id;

  // The short "reading" pause after the last guided answer. Cancelled if you leave.
  useEffect(() => {
    if (!pending || !savedId) return;
    const t = setTimeout(() => {
      saveFace(savedId, { reading: guidedFaceReading(pending), source: "guided", taken: today() });
      success();
      setPending(null);
      setPhase("result");
    }, 1500);
    return () => clearTimeout(t);
  }, [pending, savedId]);

  useEffect(() => {
    if (phase !== "selfie") return;
    let live = true;
    usedToday().then((n) => { if (live) setLeft(Math.max(0, FREE_PER_DAY - n)); });
    return () => { live = false; };
  }, [phase]);

  if (ready && !saved) return <Redirect href={id ? "/people" : "/me"} />;
  if (!saved) return <View style={s.root} />;

  const them = saved.isMe ? undefined : saved.draft.name;
  const canSelfie = saved.isMe;
  const finish = (reading: FaceReading, source: "guided" | "selfie") => {
    saveFace(saved.id, { reading, source, taken: today() });
    success();
    setPhase("result");
  };

  const pick = (value: string) => {
    tap();
    const q = FACE_QUESTIONS[step];
    const next = { ...answers, [q.key]: value };
    setAnswers(next);
    if (step < FACE_QUESTIONS.length - 1) { setStep(step + 1); return; }
    setPhase("reading");
    setPending(next);
  };

  const selfie = async (source: "selfie" | "library") => {
    setError("");
    try {
      const img = await getPhoto(source);
      if (!img) return;
      thud();
      setPhase("reading");
      finish(await readFacePhoto(saved.draft.name, img), "selfie");
    } catch (e) {
      setError(e instanceof ChatError ? e.message : "Couldn't read that photo. Try another one.");
      setPhase("selfie");
    }
  };

  const startGuided = () => { setStep(0); setPhase("guided"); };
  const back = () => {
    if (phase === "guided" && step > 0) setStep(step - 1);
    else if (phase === "guided" || phase === "selfie") setPhase(saved.face ? "result" : "intro");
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
            <View style={s.dots} accessibilityLabel={`Question ${step + 1} of ${FACE_QUESTIONS.length}`}>
              {FACE_QUESTIONS.map((_, i) => <View key={i} style={[s.dot, i <= step && s.dotOn, i === step && s.dotNow]} />)}
            </View>
          ) : <Text style={s.topTitle}>{them ? `${them}'s face` : "Your face"}</Text>}
          <SoundToggle style={s.icon} />
        </View>

        {phase === "intro" && (
          <FadeIn key="intro" style={{ gap: 14 }}>
            <View style={s.center}>
              <FaceDiagram highlight="all" size={150} />
              <Text style={s.h1}>{them ? `Read ${them}'s face` : "Read your face"}</Text>
              <Text style={s.lede}>Chinese face reading: five elements, five features, and what they say about {them ?? "you"}.</Text>
            </View>
            <PressableScale onPress={startGuided} style={[s.choice, s.choiceMain]} accessibilityLabel="Read it together, free">
              <Text style={s.choiceTitle}>Read it together</Text>
              <Text style={s.small}>
                {them ? `Answer five quick questions about ${them}'s face. Free, works offline.` : "Look in a mirror and answer five quick questions. Free, works offline."}
              </Text>
            </PressableScale>
            {canSelfie && (
              <PressableScale onPress={() => { setError(""); setPhase("selfie"); }} style={s.choice} accessibilityLabel="Read a selfie">
                <Text style={s.choiceTitle}>Read a selfie</Text>
                <Text style={s.small}>
                  {CHAT_URL ? "Take a selfie and the reader looks for you. Uses one of the day's free readings." : "Take a selfie and the reader looks for you. Switches on with the chat server."}
                </Text>
              </PressableScale>
            )}
            <Text style={s.caveat}>
              {them ? `Only with ${them}’s OK. Photo readings are for your own face only.` : "About personality, never looks. Photo readings are for your own face only."}
            </Text>
          </FadeIn>
        )}

        {phase === "guided" && (() => {
          const q = FACE_QUESTIONS[step];
          return (
            <FadeIn key={`q${step}`} from={20} style={{ gap: 14 }}>
              <View style={s.center}><FaceDiagram highlight={q.key} shape={answers.shape ?? "oval"} size={120} /></View>
              <Text style={s.kicker}>Face reading · {step + 1} of {FACE_QUESTIONS.length}</Text>
              <Text style={s.h2}>{q.ask(them)}</Text>
              <Text style={s.small}>{q.help}</Text>
              {q.options.map((o, j) => {
                const on = answers[q.key] === o.value;
                return (
                  <FadeIn key={o.value} delay={80 + j * 60}>
                    <PressableScale onPress={() => pick(o.value)} style={[s.option, on && s.optionOn]} accessibilityLabel={o.label} haptic={false}>
                      {q.key === "shape" && <FaceDiagram highlight={null} shape={o.value} size={34} />}
                      <Text style={s.optLabel}>{o.label}</Text>
                    </PressableScale>
                  </FadeIn>
                );
              })}
            </FadeIn>
          );
        })()}

        {phase === "selfie" && canSelfie && (
          <FadeIn key="selfie" style={{ gap: 14 }}>
            <View style={s.center}>
              <FaceDiagram highlight={null} size={120} />
              <Text style={s.h2}>Take a selfie</Text>
            </View>
            <View style={s.card}>
              <Text style={s.body}>✦ Just you, looking straight at the camera.</Text>
              <Text style={s.body}>✦ Hair off the face, good even light.</Text>
              <Text style={s.body}>✦ Only your own face. Photos of anyone else aren’t read.</Text>
              <Text style={s.small}>The photo is read once and never saved. The reading talks about personality, never looks.</Text>
            </View>
            {error ? <Text style={s.err}>{error}</Text> : null}
            {CHAT_URL ? (
              <>
                <PressableScale onPress={() => selfie("selfie")} style={s.cta} disabled={left === 0} accessibilityLabel="Take a selfie">
                  <Shine /><Text style={s.ctaText}>Take a selfie</Text>
                </PressableScale>
                <PressableScale onPress={() => selfie("library")} style={s.ghost} disabled={left === 0} accessibilityLabel="Choose a selfie">
                  <Text style={s.ghostText}>Choose a selfie</Text>
                </PressableScale>
                {left !== null && <Text style={s.caveat}>{left > 0 ? `${left} of ${FREE_PER_DAY} free readings left today.` : "No free readings left today. The guided reading is always free."}</Text>}
              </>
            ) : (
              <Text style={s.small}>Selfie readings switch on once the chat server is set up. The guided reading works now.</Text>
            )}
            <PressableScale onPress={startGuided} style={s.link} accessibilityLabel="Read it together instead">
              <Text style={s.linkText}>Read it together instead ›</Text>
            </PressableScale>
          </FadeIn>
        )}

        {phase === "reading" && (
          <View style={s.casting}>
            <Spinning />
            <Text style={s.incant}>Reading the face…</Text>
          </View>
        )}

        {phase === "result" && saved.face && <Result face={saved.face} them={them} onAgain={restart} />}
      </ScrollView>
    </View>
  );
}

function Result({ face, them, onAgain }: { face: SavedFace; them?: string; onAgain: () => void }) {
  const r = face.reading;
  const el = FACE[r.element];
  const shapeKey = FACE_QUESTIONS[0].options.find((o) => o.element === r.element)?.value ?? "oval";
  return (
    <View style={{ gap: 14 }}>
      <FadeIn>
        <View style={s.center}>
          <Text style={s.glyph}>{ELEMENT_GLYPH[r.element]}</Text>
          <Text style={s.kicker}>{them ? `${them} has` : "You have"}</Text>
          <Text style={s.title}>{el.title}</Text>
          <Text style={s.incant}>{r.verdict}</Text>
        </View>
      </FadeIn>
      <FadeIn delay={300}><View style={s.center}><FaceDiagram highlight="all" shape={shapeKey} size={150} /></View></FadeIn>
      {FEATURES.map((f, i) => (
        <FadeIn key={f.key} delay={500 + i * 130}>
          <View style={s.card}>
            <Text style={s.secTitle}>{f.name}</Text>
            {r[f.key].seen ? <Text style={s.small}>{r[f.key].seen}</Text> : null}
            <Text style={s.body}>{r[f.key].meaning}</Text>
          </View>
        </FadeIn>
      ))}
      <FadeIn delay={500 + FEATURES.length * 130} style={{ gap: 12 }}>
        <View style={[s.card, s.tipCard]}>
          <Text style={s.secTitle}>Try this week</Text>
          <Text style={s.body}>{r.tip}</Text>
          <Divider />
          <Text style={s.small}>{face.source === "selfie" ? "Read from a selfie" : "Read together"} on {face.taken}.</Text>
        </View>
        <PressableScale onPress={onAgain} style={s.ghost} accessibilityLabel="Read again">
          <Text style={s.ghostText}>Read again</Text>
        </PressableScale>
        <Text style={s.caveat}>Face reading is for fun and reflection. It says nothing about worth or looks.</Text>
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
  glyph: { color: C.gold, fontSize: 40 },
  title: { color: C.gold, fontSize: 28, fontFamily: F.displayBold, textAlign: "center" },
  incant: { color: C.ink, fontSize: 19, fontFamily: F.serif, textAlign: "center" },
  choice: { backgroundColor: "rgba(21,19,27,0.92)", borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 4 },
  choiceMain: { borderColor: C.rose },
  choiceTitle: { color: C.gold, fontSize: 16, fontFamily: F.display, letterSpacing: 1 },
  option: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "rgba(21,19,27,0.92)", borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16 },
  optionOn: { borderColor: C.rose, backgroundColor: "rgba(212,175,98,0.12)" },
  optLabel: { color: C.ink, fontSize: 16, fontFamily: F.display, flexShrink: 1 },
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
