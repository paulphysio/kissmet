// Today: the Moon right now, your numerology day, one blunt task per person
// you've saved, your cycle (private, if you track it) and a quick crush check.
import { useMemo, useState } from "react";
import { Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card, MoonDisc, u } from "@/components/Ui";
import { dateError, maskDate } from "@/components/PersonForm";
import { FadeIn, PressableScale, Shine, SoundToggle, Starfield, thud } from "@/components/motion";
import { Inlay } from "@/components/Ornament";
import { cycleInfo, PHASE, useCycle } from "@/lib/cycle";
import { toPerson } from "@/lib/pair";
import { useProfiles } from "@/lib/profiles";
import { checkCrush, dailyTasks, moonNow, personalDay, type Crush } from "@/lib/today";
import { C, F, tint } from "@/lib/theme";

const localDate = (tz?: string) => new Intl.DateTimeFormat("en-CA", tz ? { timeZone: tz } : {}).format(new Date());
const greeting = () => { const h = new Date().getHours(); return h < 5 ? "Late night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
const deviceTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export default function Today() {
  const insets = useSafeAreaInsets();
  const { ready, profiles } = useProfiles();
  const { starts } = useCycle();
  const meP = profiles.find((p) => p.isMe);
  const others = profiles.filter((p) => !p.isMe).slice(0, 12);
  const tz = meP?.draft.city?.tz ?? deviceTz();
  const today = localDate(tz);

  const moon = useMemo(() => moonNow(), []);
  // Recompute only when the saved people change, not on every keystroke below.
  const peopleKey = [meP, ...others].map((p) => p && `${p.id}:${p.updated}`).join("|");
  const tasks = useMemo(() => {
    if (!meP) return [];
    return dailyTasks(toPerson(meP.draft), others.map((p) => toPerson(p.draft)), today, tz);
  }, [peopleKey, today, tz]); // eslint-disable-line react-hooks/exhaustive-deps
  const pd = meP ? personalDay(meP.draft.date, today) : null;
  const cyc = meP ? cycleInfo(starts, today) : null;

  const [mine, setMine] = useState("");
  const [theirs, setTheirs] = useState("");
  const [crush, setCrush] = useState<Crush | null>(null);
  const [crushErr, setCrushErr] = useState("");
  const myDate = mine || meP?.draft.date || "";
  const runCrush = () => {
    if (dateError(myDate) || dateError(theirs)) { setCrushErr("Add both birthdays as YYYY-MM-DD."); return; }
    Keyboard.dismiss();
    thud();
    setCrushErr("");
    setCrush(checkCrush(myDate, theirs, tz));
  };

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={30} />
      <ScrollView contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 48 }]} keyboardShouldPersistTaps="handled">
        <View style={s.topBar}>
          <PressableScale onPress={() => router.back()} style={s.back} accessibilityLabel="Back">
            <Text style={s.backText}>‹</Text>
          </PressableScale>
          <Text style={s.topTitle}>Today</Text>
          <SoundToggle style={s.back} />
        </View>

        <View style={{ gap: 14 }}>
          <FadeIn>
            <Text style={s.date}>{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</Text>
            <Text style={s.h1}>{greeting()}{meP ? `, ${meP.draft.name}` : ""}</Text>
          </FadeIn>

          <Card delay={80}>
            <View style={s.moonRow}>
              <MoonDisc angle={moon.angle} size={68} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.moonName}>{moon.phase}</Text>
                <Text style={u.small}>{moon.lit}% lit, {moon.waxing ? "growing" : "shrinking"}</Text>
              </View>
            </View>
            <Text style={u.body}>{moon.tip}</Text>
          </Card>

          {pd ? (
            <Card title={`Personal day ${pd.day}`} delay={160}>
              <Text style={u.body}>{pd.text}</Text>
              <Text style={u.small}>From your birthday and today’s date. You’re in personal year {pd.year}.</Text>
            </Card>
          ) : ready ? (
            <Card title="Add yourself first" delay={160}>
              <Text style={u.body}>Your numbers, tasks and crush checks start from your birthday.</Text>
              <PressableScale onPress={() => router.push("/me")} style={s.link} accessibilityLabel="Add yourself">
                <Text style={s.linkText}>Add yourself ›</Text>
              </PressableScale>
            </Card>
          ) : null}

          {cyc ? (
            <Card title={`Cycle day ${cyc.day}`} right={PHASE[cyc.phase].title} delay={220}>
              <Text style={u.body}>{PHASE[cyc.phase].note}</Text>
              <Text style={u.small}>Private: only on this phone, never shown to anyone.</Text>
            </Card>
          ) : null}

          {meP ? (
            <Card title="Today’s tasks" delay={280}>
              {tasks.length === 0 ? (
                <>
                  <Text style={u.body}>Blunt daily tasks start when you add someone you’re dating or curious about.</Text>
                  <PressableScale onPress={() => router.push({ pathname: "/me", params: { add: "1" } })} style={s.link} accessibilityLabel="Add someone">
                    <Text style={s.linkText}>Add someone ›</Text>
                  </PressableScale>
                </>
              ) : tasks.map((t) => (
                <View key={t.name} style={s.task}>
                  <Text style={u.label}>{t.name}</Text>
                  <Text style={s.taskText}>{t.text}</Text>
                </View>
              ))}
            </Card>
          ) : null}

          <Card title="Check a crush" delay={340}>
            <Text style={u.small}>Just two birthdays, no names. A rough read: add them properly for the full match.</Text>
            <View style={s.dates}>
              <TextInput
                style={s.input}
                value={myDate}
                onChangeText={(t) => setMine(maskDate(t))}
                placeholder="Your birthday"
                placeholderTextColor={C.mute}
                keyboardType="number-pad"
                maxLength={10}
                accessibilityLabel="Your birthday, YYYY-MM-DD"
              />
              <TextInput
                style={s.input}
                value={theirs}
                onChangeText={(t) => setTheirs(maskDate(t))}
                placeholder="Their birthday"
                placeholderTextColor={C.mute}
                keyboardType="number-pad"
                maxLength={10}
                accessibilityLabel="Their birthday, YYYY-MM-DD"
              />
            </View>
            {crushErr ? <Text style={s.err}>{crushErr}</Text> : null}
            <PressableScale onPress={runCrush} style={s.cta} accessibilityLabel="Reveal the crush check">
              <Shine /><Text style={s.ctaText}>Reveal</Text>
            </PressableScale>
            {crush ? (
              <FadeIn key={`${myDate}-${theirs}`}>
                <View style={s.crush}>
                  <Text style={s.crushNum}>{crush.score}</Text>
                  <Text style={s.crushVerdict}>{crush.verdict}</Text>
                  <Text style={[u.body, { textAlign: "center" }]}>{crush.line}</Text>
                  <PressableScale onPress={() => router.push("/")} style={[s.link, { alignSelf: "center" }]} accessibilityLabel="Read the full match">
                    <Text style={s.linkText}>Read the full match ›</Text>
                  </PressableScale>
                </View>
              </FadeIn>
            ) : null}
          </Card>

          <Text style={s.caveat}>For entertainment and reflection.</Text>
        </View>
      </ScrollView>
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
  date: { color: C.mute, fontSize: 12, fontFamily: F.display, letterSpacing: 2, textTransform: "uppercase" },
  h1: { color: C.ink, fontSize: 28, fontFamily: F.displayBold, marginTop: 4 },
  moonRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  moonName: { color: C.gold, fontSize: 22, fontFamily: F.displayBold },
  task: { gap: 3, borderLeftColor: C.cardEdge, borderLeftWidth: 2, paddingLeft: 12 },
  taskText: { color: C.ink, fontSize: 18, lineHeight: 24, fontFamily: F.serif },
  dates: { flexDirection: "row", gap: 10 },
  input: { flex: 1, minWidth: 0, backgroundColor: C.bg, color: C.ink, borderColor: C.cardEdge, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 16, minHeight: 48 },
  err: { color: C.warn, fontSize: 14 },
  cta: { backgroundColor: C.rose, borderRadius: 16, overflow: "hidden", paddingVertical: 15, alignItems: "center" },
  ctaText: { color: C.onAccent, fontSize: 15, fontFamily: F.displayBold, letterSpacing: 1 },
  crush: { alignItems: "center", gap: 4, paddingTop: 8, borderTopColor: tint(C.cardEdge, 0.8), borderTopWidth: 1, marginTop: 4 },
  crushNum: { color: C.gold, fontSize: 56, fontFamily: F.displayBold },
  crushVerdict: { color: C.rose, fontSize: 16, fontFamily: F.display, letterSpacing: 1 },
  link: { alignSelf: "flex-start", paddingVertical: 6 },
  linkText: { color: C.gold, fontSize: 14, fontFamily: F.display },
  caveat: { color: C.mute, fontSize: 12, textAlign: "center", marginTop: 4 },
});
