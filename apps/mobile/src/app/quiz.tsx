// Witchy quiz: six questions (four witchy, two dreams), one at a time, then back
// to the profile. ?part=dreams asks only the two dream questions. Questions with
// a max above 1 take several answers and wait for Next; the rest move on at a tap.
import { useEffect, useState } from "react";
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FadeIn, PressableScale, Starfield, success, tap, useReducedMotion, SoundToggle } from "@/components/motion";
import { Inlay, Rosette } from "@/components/Ornament";
import { getProfile, saveQuiz, useProfiles } from "@/lib/profiles";
import { DREAM_STEP, many, QUESTIONS, type QuizAnswers } from "@/lib/witch";
import { C, F, tint } from "@/lib/theme";

type Partial4 = Partial<Omit<QuizAnswers, "taken">>;
const WITCHY = ["element", "hour", "craft", "mood"] as const;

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

export default function Quiz() {
  const insets = useSafeAreaInsets();
  const { id, part } = useLocalSearchParams<{ id: string; part?: string }>();
  const { ready } = useProfiles();
  const saved = getProfile(id);
  // Only jump to the dreams if the first four are already answered.
  const dreamsOnly = part === "dreams" && WITCHY.every((k) => saved?.quiz?.[k]);
  const first = dreamsOnly ? DREAM_STEP : 0;
  const [step, setStep] = useState(first);
  const [answers, setAnswers] = useState<Partial4>(() => saved?.quiz ?? {});
  const [casting, setCasting] = useState(false);

  useEffect(() => {
    if (!casting) return;
    const t = setTimeout(() => { success(); router.back(); }, 1400);
    return () => clearTimeout(t);
  }, [casting]);

  if (ready && !saved) return <Redirect href="/people" />;
  if (!saved) return <View style={s.root} />;

  const them = saved.isMe ? undefined : saved.draft.name;
  const q = QUESTIONS[step];
  const inDreams = step >= DREAM_STEP;
  const tight = q.options.length > 6;
  const max = q.max ?? 1;
  const multi = max > 1;
  const chosen = many(answers[q.key] as string | string[] | undefined);

  const advance = (next: Partial4) => {
    if (step < QUESTIONS.length - 1) { setStep(step + 1); return; }
    saveQuiz(saved.id, { ...(next as Omit<QuizAnswers, "taken">), taken: new Date().toISOString().slice(0, 10) });
    setCasting(true);
  };

  const pick = (value: string) => {
    tap();
    if (!multi) {
      const next = { ...answers, [q.key]: value } as Partial4;
      setAnswers(next);
      advance(next);
      return;
    }
    // Toggle; past the limit, the earliest pick makes room for the new one.
    let list = chosen.includes(value) ? chosen.filter((v) => v !== value) : [...chosen, value];
    if (list.length > max) list = list.slice(list.length - max);
    setAnswers({ ...answers, [q.key]: list } as Partial4);
  };

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={30} />
      <View style={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }]}>
        <View style={s.topBar}>
          <PressableScale onPress={() => (step > first && !casting ? setStep(step - 1) : router.back())} style={s.back} accessibilityLabel="Back">
            <Text style={s.backText}>‹</Text>
          </PressableScale>
          <View style={s.dots} accessibilityLabel={`Question ${step + 1} of ${QUESTIONS.length}`}>
            {QUESTIONS.map((_, i) => <View key={i} style={[s.dot, i <= step && s.dotOn, i === step && s.dotNow]} />)}
          </View>
          <SoundToggle style={s.back} />
        </View>

        {casting ? (
          <View style={s.casting}>
            <Spinning />
            <Text style={s.incant}>{inDreams ? "Reading the dreams…" : `Casting ${them ? `${them}'s` : "your"} reading…`}</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
          <FadeIn key={step} from={20}>
            <Text style={s.kicker}>
              {inDreams ? `Dreams · ${step - DREAM_STEP + 1} of ${QUESTIONS.length - DREAM_STEP}` : `Witchy analysis · ${step + 1} of ${DREAM_STEP}`}
            </Text>
            <Text style={[s.h1, multi && s.h1Multi]}>{q.ask(them)}</Text>
            {multi && <Text style={s.hint}>Pick up to {max}. Your first pick leads the reading.</Text>}
            <View style={s.grid}>
              {q.options.map((o, j) => {
                const on = chosen.includes(o.value);
                const order = multi && on ? chosen.indexOf(o.value) + 1 : 0;
                return (
                  <FadeIn key={o.value} delay={80 + j * 60} style={s.cell}>
                    <PressableScale onPress={() => pick(o.value)} style={[s.option, tight && s.optionTight, on && s.optionOn]} accessibilityLabel={o.label} selected={on} haptic={false}>
                      {order > 0 && <Text style={s.badge}>{order}</Text>}
                      <Text style={s.optGlyph}>{o.glyph}</Text>
                      <Text style={s.optLabel}>{o.label}</Text>
                    </PressableScale>
                  </FadeIn>
                );
              })}
            </View>
            {multi && (
              <PressableScale
                onPress={() => advance(answers)}
                disabled={!chosen.length}
                style={s.next}
                accessibilityLabel={step < QUESTIONS.length - 1 ? "Next question" : "Finish the quiz"}
              >
                <Text style={s.nextText}>{chosen.length ? (step < QUESTIONS.length - 1 ? "Next" : "Reveal") : "Pick at least one"}</Text>
              </PressableScale>
            )}
          </FadeIn>
          </ScrollView>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { flex: 1, paddingHorizontal: 16 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 28 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  dots: { flexDirection: "row", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.cardEdge },
  dotOn: { backgroundColor: C.rose },
  dotNow: { width: 24 },
  kicker: { color: C.mute, fontSize: 12, fontFamily: F.display, letterSpacing: 2, textTransform: "uppercase" },
  h1: { color: C.ink, fontSize: 26, fontFamily: F.displayBold, marginTop: 8, marginBottom: 24 },
  h1Multi: { marginBottom: 6 },
  hint: { color: C.mute, fontSize: 14, marginBottom: 18 },
  badge: { position: "absolute", top: 8, right: 10, color: C.onAccent, backgroundColor: C.rose, fontSize: 11, fontWeight: "700", width: 20, height: 20, lineHeight: 20, textAlign: "center", borderRadius: 10, overflow: "hidden" },
  next: { marginTop: 18, backgroundColor: C.rose, borderRadius: 16, paddingVertical: 16, alignItems: "center" },
  nextText: { color: C.onAccent, fontSize: 16, fontFamily: F.display, letterSpacing: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  cell: { width: "50%", padding: 6 },
  option: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, paddingVertical: 22, alignItems: "center", gap: 8 },
  optionTight: { paddingVertical: 14, gap: 4 },
  optionOn: { borderColor: C.rose, backgroundColor: tint(C.rose, 0.12) },
  optGlyph: { color: C.gold, fontSize: 32 },
  optLabel: { color: C.ink, fontSize: 15, fontFamily: F.display },
  casting: { flex: 1, alignItems: "center", justifyContent: "center", gap: 20, paddingBottom: 80 },
  incant: { color: C.ink, fontSize: 20, fontFamily: F.serif, textAlign: "center" },
});
