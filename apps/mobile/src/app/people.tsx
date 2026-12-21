// Your people: everyone saved on this phone. Tap to know them, or read a match.
import { useMemo } from "react";
import { LayoutAnimation, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { buildChart, resolveBirth, signOf } from "@kissmet/engine";
import { FadeIn, PressableScale, SkeletonCard, Starfield, thud, SoundToggle, Shine } from "@/components/motion";
import { Inlay } from "@/components/Ornament";
import { goToThem } from "@/lib/pair";
import { clearProfiles, deleteProfile, getMe, useProfiles, type SavedProfile } from "@/lib/profiles";
import { clearTarot } from "@/lib/tarotHistory";
import { confirmDelete } from "@/lib/confirm";
import { C, F, tint } from "@/lib/theme";
import { DailyNotesCard } from "@/components/DailyNotesCard";
import { disableDaily, refreshDaily } from "@/lib/notify";
import { clearRooms } from "@/lib/rooms";
import { clearCycle } from "@/lib/cycle";
import { leaveMeet } from "@/lib/meet";
import { getNotify, setNotify } from "@/lib/notifySettings";

const SIGN_GLYPH: Record<string, string> = {
  Aries: "♈︎", Taurus: "♉︎", Gemini: "♊︎", Cancer: "♋︎", Leo: "♌︎", Virgo: "♍︎",
  Libra: "♎︎", Scorpio: "♏︎", Sagittarius: "♐︎", Capricorn: "♑︎", Aquarius: "♒︎", Pisces: "♓︎",
};

function sunSign(p: SavedProfile) {
  try {
    const d = p.draft;
    return signOf(buildChart(resolveBirth({ date: d.date, time: d.time || undefined, tz: d.city!.tz })).lon.Sun!);
  } catch {
    return null;
  }
}

export default function People() {
  const insets = useSafeAreaInsets();
  const { ready, profiles } = useProfiles();
  const signs = useMemo(() => new Map(profiles.map((p) => [p.id, sunSign(p)])), [profiles]);
  const hasMe = profiles.some((p) => p.isMe);
  const canCompare = hasMe && profiles.filter((p) => !p.isMe).length >= 2;

  const remove = (p: SavedProfile) =>
    confirmDelete(
      p.isMe ? "Delete your own details?" : `Delete ${p.draft.name}?`,
      p.isMe ? "Your birth details and readings are removed from this phone." : "Their details and readings are removed from this phone.",
      "Delete",
      () => { thud(); LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); deleteProfile(p.id); const n = getNotify(); if (n?.personId === p.id) setNotify({ ...n, personId: null }); refreshDaily(); },
    );

  const wipe = () =>
    confirmDelete(
      "Delete all your data?",
      "Everyone saved here, you included, with every match, quiz, palm, face and tarot reading, chat and cycle date, is removed from this phone. This can't be undone.",
      "Delete everything",
      () => { thud(); clearProfiles(); clearTarot(); disableDaily(); clearRooms(); clearCycle(); leaveMeet().catch(() => {}); router.dismissTo("/"); },
    );

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={28} />
      <ScrollView contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }]}>
        <View style={s.topBar}>
          <PressableScale onPress={() => router.back()} style={s.back} accessibilityLabel="Back">
            <Text style={s.backText}>‹</Text>
          </PressableScale>
          <Text style={s.topTitle}>Your people</Text>
          <SoundToggle style={s.back} />
        </View>

        {!ready ? (
          <View style={{ gap: 12 }}><SkeletonCard lines={1} /><SkeletonCard lines={1} /></View>
        ) : (
          <View style={{ gap: 10 }}>
            {!hasMe && (
              <FadeIn>
                <PressableScale onPress={() => router.push("/me")} style={[s.row, s.invite]} accessibilityLabel="Add yourself">
                  <Text style={s.glyph}>✦</Text>
                  <View style={s.mid}>
                    <Text style={s.name}>Add yourself first</Text>
                    <Text style={s.sub}>So every match starts with you</Text>
                  </View>
                </PressableScale>
              </FadeIn>
            )}
            {profiles.map((p, i) => {
              const sign = signs.get(p.id);
              return (
                <FadeIn key={p.id} delay={i * 50}>
                  <View style={s.row}>
                    <PressableScale
                      onPress={() => router.push({ pathname: "/me", params: { id: p.id } })}
                      style={s.rowMain}
                      accessibilityLabel={`Open ${p.draft.name}`}
                    >
                      <Text style={s.glyph}>{sign ? SIGN_GLYPH[sign] : "✦"}</Text>
                      <View style={s.mid}>
                        <Text style={s.name} numberOfLines={1}>{p.draft.name}{p.isMe ? "  · you" : ""}</Text>
                        <Text style={s.sub} numberOfLines={1}>
                          {[sign, p.draft.date, p.draft.city?.name].filter(Boolean).join(" · ")}
                          {p.quiz ? "  ✧ witch read" : ""}
                        </Text>
                      </View>
                    </PressableScale>
                    {!p.isMe && getMe() && (
                      <PressableScale
                        onPress={() => { goToThem(p.draft); router.dismissTo("/"); }}
                        style={s.match}
                        accessibilityLabel={`Read a match with ${p.draft.name}`}
                      >
                        <Text style={s.matchText}>Match</Text>
                      </PressableScale>
                    )}
                    <PressableScale onPress={() => remove(p)} style={s.del} accessibilityLabel={`Delete ${p.draft.name}`}>
                      <Text style={s.delText}>×</Text>
                    </PressableScale>
                  </View>
                </FadeIn>
              );
            })}
            {profiles.length === 0 && hasMe === false && (
              <Text style={s.empty}>People you read are saved here, on this phone only.</Text>
            )}
            {canCompare && (
              <FadeIn delay={profiles.length * 50 + 40}>
                <PressableScale onPress={() => router.push("/compare")} style={s.compare} accessibilityLabel="Compare people side by side">
                  <Text style={s.compareText}>⚖︎  Compare side by side</Text>
                  <Text style={s.sub}>Two or three people against you</Text>
                </PressableScale>
              </FadeIn>
            )}
            {profiles.some((p) => !p.isMe) && (
              <FadeIn delay={profiles.length * 50 + 60}>
                <DailyNotesCard people={profiles.filter((p) => !p.isMe)} hasMe={profiles.some((p) => p.isMe)} />
              </FadeIn>
            )}
            <FadeIn delay={profiles.length * 50 + 80}>
              <PressableScale onPress={() => router.push({ pathname: "/me", params: { add: "1" } })} style={s.cta} accessibilityLabel="Add someone">
                <Shine /><Text style={s.ctaText}>Add someone</Text>
              </PressableScale>
            </FadeIn>
            <PressableScale onPress={() => router.push("/privacy")} style={{ alignSelf: "center", paddingVertical: 8 }} accessibilityLabel="Privacy and rules"><Text style={{ color: C.mute, fontSize: 13, textDecorationLine: "underline" }}>Privacy and rules</Text></PressableScale>
            {profiles.length > 0 && (
              <PressableScale onPress={wipe} style={s.wipe} accessibilityLabel="Delete all my data">
                <Text style={s.wipeText}>Delete all my data</Text>
              </PressableScale>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 16 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 2 },
  row: { flexDirection: "row", alignItems: "center", backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, paddingLeft: 14, minHeight: 68 },
  invite: { borderColor: C.rose, borderStyle: "dashed", paddingVertical: 12 },
  rowMain: { flexDirection: "row", alignItems: "center", flex: 1, paddingVertical: 12 },
  glyph: { color: C.gold, fontSize: 26, width: 36, textAlign: "center" },
  mid: { flex: 1, marginLeft: 10 },
  name: { color: C.ink, fontSize: 16, fontFamily: F.display },
  sub: { color: C.mute, fontSize: 12, marginTop: 3 },
  match: { borderColor: C.rose, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, marginLeft: 6 },
  matchText: { color: C.gold, fontSize: 12, fontFamily: F.display },
  del: { width: 44, height: 56, alignItems: "center", justifyContent: "center" },
  delText: { color: C.mute, fontSize: 22 },
  empty: { color: C.mute, fontSize: 14, textAlign: "center", padding: 16 },
  compare: { borderColor: C.rose, borderWidth: 1, borderRadius: 16, paddingVertical: 14, alignItems: "center", backgroundColor: tint(C.rose, 0.08), marginTop: 8 },
  compareText: { color: C.gold, fontSize: 16, fontFamily: F.display, letterSpacing: 1 },
  cta: { backgroundColor: C.rose, borderRadius: 16, overflow: "hidden", paddingVertical: 17, alignItems: "center", marginTop: 8 },
  ctaText: { color: C.onAccent, fontSize: 16, fontFamily: F.displayBold, letterSpacing: 1 },
  wipe: { alignSelf: "center", paddingVertical: 14, paddingHorizontal: 20, marginTop: 18 },
  wipeText: { color: C.warn, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
});
