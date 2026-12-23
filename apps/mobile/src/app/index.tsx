// Three-step flow: intro → you → them. Each step slides in from the side
// it comes from; the starfield stays put behind them.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Animated, Easing, Keyboard, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { emptyPerson, PersonForm, personValid, type PersonDraft } from "@/components/PersonForm";
import { FadeIn, PressableScale, Breathe, Starfield, thud, useReducedMotion, SoundToggle, Shine } from "@/components/motion";
import { Orbit } from "@/components/Orbit";
import { Divider, Inlay } from "@/components/Ornament";
import { setPair, takeJump, toPerson } from "@/lib/pair";
import { getMe, saveProfile } from "@/lib/profiles";
import { C, F, tint } from "@/lib/theme";
import { ROOMS_ON } from "@/lib/rooms";

type Step = 0 | 1 | 2;

function Slide({ dir, children }: { dir: 1 | -1; children: ReactNode }) {
  const [v] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: reduced ? 1 : 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, reduced]);
  const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [dir * 48, 0] });
  return <Animated.View style={{ opacity: v, transform: [{ translateX }] }}>{children}</Animated.View>;
}

function Dots({ step }: { step: Step }) {
  return (
    <View style={s.dots} accessibilityLabel={`Step ${step} of 2`}>
      {[1, 2].map((i) => <View key={i} style={[s.dot, i <= step && s.dotOn, i === step && s.dotNow]} />)}
    </View>
  );
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [a, setA] = useState<PersonDraft>(emptyPerson);
  const [b, setB] = useState<PersonDraft>(emptyPerson);
  const [tried, setTried] = useState(false);
  const [kb, setKb] = useState(0);

  // Android edge-to-edge doesn't shrink the screen for the keyboard: pad for it.
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => setKb(e.endCoordinates.height));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKb(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const goTo = (next: Step) => {
    setDir(next > step ? 1 : -1);
    setTried(false);
    // Reuse "Know yourself" details for step one when the form is still empty.
    const me = getMe();
    if (next >= 1 && me && !a.name && !a.date) setA(me);
    setStep(next);
  };

  // Coming back from Know yourself with "Read a match": skip straight to them.
  useFocusEffect(
    useCallback(() => {
      const j = takeJump();
      if (!j) return;
      const me = getMe();
      if (me) setA(me);
      if (j.b) setB(j.b);
      setDir(1);
      setTried(false);
      setStep(me ? 2 : 1);
    }, []),
  );

  const next = () => {
    const current = step === 1 ? a : b;
    if (!personValid(current)) { setTried(true); return; }
    Keyboard.dismiss();
    if (step === 1) return goTo(2);
    thud();
    // Both people are saved to Your people; the first match makes person one "you".
    saveProfile(a, getMe() ? {} : { isMe: true });
    saveProfile(b);
    setPair(toPerson(a), toPerson(b));
    router.push("/result");
  };

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield />
      <ScrollView
        contentContainerStyle={[s.page, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 + kb }]}
        keyboardShouldPersistTaps="handled"
      >
        {step === 0 ? (
          <Slide key="intro" dir={dir}>
            <SoundToggle style={s.introSound} />
            <View style={s.hero}>
              <FadeIn delay={100}><Breathe period={7000} grow={0.04} tilt={4}><Orbit size={210} /></Breathe></FadeIn>
              <FadeIn delay={300}><Text style={s.brand}>Kissmet</Text></FadeIn>
              <FadeIn delay={380}><Divider style={{ width: 180 }} /></FadeIn>
              <FadeIn delay={450}>
                <Text style={s.tag}>Four ancient systems. One honest answer about the two of you.</Text>
              </FadeIn>
              <FadeIn delay={650} style={s.ctaWrap}>
                <PressableScale onPress={() => goTo(1)} style={s.cta} accessibilityLabel="Read a match">
                  <Shine /><Text style={s.ctaText}>Read a match</Text>
                </PressableScale>
                <PressableScale onPress={() => router.push("/today")} style={s.ghost} accessibilityLabel="Today">
                  <Text style={s.ghostText}>Today</Text>
                </PressableScale>
                <PressableScale onPress={() => router.push("/me")} style={s.ghost} accessibilityLabel="Know yourself">
                  <Text style={s.ghostText}>Know yourself</Text>
                </PressableScale>
                <PressableScale onPress={() => router.push("/people")} style={s.ghost} accessibilityLabel="Your people">
                  <Text style={s.ghostText}>Your people</Text>
                </PressableScale>
                <PressableScale onPress={() => router.push("/tarot")} style={s.ghost} accessibilityLabel="Tarot spreads">
                  <Text style={s.ghostText}>Tarot spreads</Text>
                </PressableScale>
                {ROOMS_ON && (
                  <PressableScale onPress={() => router.push("/meet")} style={s.ghost} accessibilityLabel="Meet new people">
                    <Text style={s.ghostText}>Meet new people</Text>
                  </PressableScale>
                )}
                <View style={s.pairRow}>
                  <View style={s.half}>
                    <PressableScale onPress={() => router.push("/palm")} style={s.ghost} accessibilityLabel="Palm reading">
                      <Text style={s.ghostText}>Palm reading</Text>
                    </PressableScale>
                  </View>
                  <View style={s.half}>
                    <PressableScale onPress={() => router.push("/face")} style={s.ghost} accessibilityLabel="Face reading">
                      <Text style={s.ghostText}>Face reading</Text>
                    </PressableScale>
                  </View>
                </View>
              </FadeIn>
              <FadeIn delay={800}>
                <Text style={s.fine}>Works for anyone whose birthday you know. Birth data stays on this phone.</Text>
              </FadeIn>
            </View>
          </Slide>
        ) : (
          <Slide key={`step-${step}`} dir={dir}>
            <View style={s.topBar}>
              <PressableScale onPress={() => goTo(step === 1 ? 0 : 1)} style={s.back} accessibilityLabel="Back">
                <Text style={s.backText}>‹</Text>
              </PressableScale>
              <Dots step={step} />
              <SoundToggle style={s.back} />
            </View>
            <Text style={s.h1}>{step === 1 ? "Start with you" : "Now, them"}</Text>
            <Text style={s.lede}>
              {step === 1
                ? "A codename is enough. Nobody sees your real name."
                : `Who are you reading${a.name.trim() ? ` ${a.name.trim()}` : ""} with? Their exact birth time sharpens the reading.`}
            </Text>
            <PersonForm
              value={step === 1 ? a : b}
              onChange={step === 1 ? setA : setB}
              showErrors={tried}
              namePlaceholder={step === 1 ? "e.g. Ember" : "e.g. Tide"}
            />
            {tried && <Text style={s.err}>Add a codename, a valid birth date and a city to continue.</Text>}
            <PressableScale onPress={next} style={[s.cta, { marginTop: 16 }]} accessibilityLabel={step === 1 ? "Next" : "Read our match"}>
              <Shine /><Text style={s.ctaText}>{step === 1 ? "Next" : "Read our match"}</Text>
            </PressableScale>
          </Slide>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 16, flexGrow: 1 },
  introSound: { position: "absolute", right: 0, top: 0, width: 44, height: 44, alignItems: "center", justifyContent: "center", zIndex: 2 },
  hero: { alignItems: "center", paddingTop: 48, gap: 14 },
  brand: { color: C.gold, fontSize: 44, fontFamily: F.displayBold, letterSpacing: 3, textAlign: "center", marginTop: 8 },
  tag: { color: C.ink, fontSize: 21, lineHeight: 27, fontFamily: F.serif, textAlign: "center", paddingHorizontal: 12 },
  ctaWrap: { alignSelf: "stretch", marginTop: 18, gap: 10 },
  fine: { color: C.mute, fontSize: 12, textAlign: "center", opacity: 0.8, paddingHorizontal: 24 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  dots: { flexDirection: "row", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.cardEdge },
  dotOn: { backgroundColor: C.rose },
  dotNow: { width: 24 },
  h1: { color: C.ink, fontSize: 28, fontFamily: F.displayBold },
  lede: { color: C.mute, fontSize: 18, lineHeight: 24, fontFamily: F.serif, marginTop: 6, marginBottom: 16 },
  err: { color: C.warn, fontSize: 14, marginTop: 12 },
  cta: { backgroundColor: C.rose, borderRadius: 16, overflow: "hidden", paddingVertical: 17, alignItems: "center" },
  ctaText: { color: C.onAccent, fontSize: 16, fontFamily: F.displayBold, letterSpacing: 1 },
  ghost: { borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, paddingVertical: 16, alignItems: "center", backgroundColor: tint(C.card, 0.6) },
  ghostText: { color: C.gold, fontSize: 15, fontFamily: F.display, letterSpacing: 1 },
  pairRow: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
});
