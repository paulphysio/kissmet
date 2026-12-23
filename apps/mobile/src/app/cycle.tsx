// Your cycle: private, on this phone only, never shared with a match.
import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FadeIn, PressableScale, Shine, SoundToggle, Starfield, oops, success, thud } from "@/components/motion";
import { Inlay } from "@/components/Ornament";
import { confirmDelete } from "@/lib/confirm";
import { clearCycle, cycleInfo, logStart, PHASE, removeStart, useCycle } from "@/lib/cycle";
import { localDate } from "@/lib/dailyNote";
import { C, F, tint } from "@/lib/theme";

const pretty = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

export default function Cycle() {
  const insets = useSafeAreaInsets();
  const { ready, starts } = useCycle();
  const today = localDate(new Date());
  const info = cycleInfo(starts, today);
  const [past, setPast] = useState("");
  const [err, setErr] = useState("");

  const addPast = () => {
    const d = past.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d)) || d > today) { oops(); setErr("Use a past date like 2026-11-20."); return; }
    logStart(d); setPast(""); setErr(""); success();
  };

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={20} />
      <ScrollView contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }]}>
        <View style={s.topBar}>
          <PressableScale onPress={() => router.back()} style={s.back} accessibilityLabel="Back">
            <Text style={s.backText}>‹</Text>
          </PressableScale>
          <Text style={s.topTitle}>Your cycle</Text>
          <SoundToggle style={s.back} />
        </View>

        <Text style={s.privacy}>Private to you. Kept on this phone only, never sent anywhere and never shown to anyone you match with.</Text>

        {ready && (
          <FadeIn style={{ gap: 14 }}>
            {info ? (
              <View style={s.card}>
                <Text style={s.kicker}>Day {info.day} of about {info.length}</Text>
                <Text style={s.big}>{PHASE[info.phase].title}</Text>
                <Text style={s.body}>{PHASE[info.phase].note}</Text>
                <Text style={s.small}>
                  Next period around {pretty(info.next)} ({info.daysToNext === 0 ? "today" : `in ${info.daysToNext} day${info.daysToNext === 1 ? "" : "s"}`}).
                  {info.fromHistory ? "" : " Log a few more months for a better guess."}
                </Text>
              </View>
            ) : (
              <View style={s.card}>
                <Text style={s.body}>Log when your last period started, and Kissmet will show where you are in your cycle.</Text>
              </View>
            )}

            {!starts.includes(today) && (
              <PressableScale onPress={() => { logStart(today); success(); }} style={s.cta} accessibilityLabel="My period started today">
                <Shine /><Text style={s.ctaText}>My period started today</Text>
              </PressableScale>
            )}

            <View style={s.card}>
              <Text style={s.label}>Add an earlier start date</Text>
              <View style={s.row}>
                <TextInput style={s.input} value={past} onChangeText={setPast} placeholder="YYYY-MM-DD" placeholderTextColor={C.mute}
                  accessibilityLabel="Earlier start date" onSubmitEditing={addPast} />
                <PressableScale onPress={addPast} style={s.add} accessibilityLabel="Add date"><Text style={s.addText}>Add</Text></PressableScale>
              </View>
              {err ? <Text style={s.err}>{err}</Text> : null}
              {starts.map((d) => (
                <View key={d} style={s.entry}>
                  <Text style={s.body}>{pretty(d)}</Text>
                  <PressableScale onPress={() => removeStart(d)} style={s.del} accessibilityLabel={`Remove ${d}`}><Text style={s.delText}>×</Text></PressableScale>
                </View>
              ))}
            </View>

            <Text style={s.small}>A rough guide from averages, not medical advice, and not a way to prevent pregnancy.</Text>
            {starts.length > 0 && (
              <PressableScale onPress={() => confirmDelete("Delete your cycle data?", "Every date you logged is removed from this phone.", "Delete",
                () => { thud(); clearCycle(); })} style={s.wipe} accessibilityLabel="Delete my cycle data">
                <Text style={s.wipeText}>Delete my cycle data</Text>
              </PressableScale>
            )}
          </FadeIn>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 16, gap: 14 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  privacy: { color: C.good, fontSize: 13, lineHeight: 19, textAlign: "center" },
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 8 },
  kicker: { color: C.mute, fontSize: 12, letterSpacing: 2, textTransform: "uppercase" },
  big: { color: C.gold, fontSize: 26, fontFamily: F.displayBold },
  body: { color: C.ink, fontSize: 15, lineHeight: 22 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19, textAlign: "center" },
  label: { color: C.gold, fontSize: 12, fontFamily: F.display, letterSpacing: 1.5 },
  row: { flexDirection: "row", gap: 8 },
  input: { flex: 1, color: C.ink, backgroundColor: tint(C.bg, 0.6), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  add: { borderColor: C.rose, borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, justifyContent: "center" },
  addText: { color: C.gold, fontFamily: F.display },
  err: { color: C.warn, fontSize: 13 },
  entry: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopColor: C.cardEdge, borderTopWidth: 1, paddingTop: 6 },
  del: { width: 40, height: 36, alignItems: "center", justifyContent: "center" },
  delText: { color: C.mute, fontSize: 20 },
  cta: { backgroundColor: C.rose, borderRadius: 16, overflow: "hidden", paddingVertical: 16, alignItems: "center" },
  ctaText: { color: C.onAccent, fontSize: 16, fontFamily: F.displayBold, letterSpacing: 1 },
  wipe: { alignSelf: "center", paddingVertical: 12 },
  wipeText: { color: C.warn, fontSize: 14, fontFamily: F.display },
});
