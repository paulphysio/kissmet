// One system in detail ("Western astrology", "Numerology", ...) for you or a
// saved person (?id=). Chips switch between systems. Sex & intimacy and libido
// show only on your own page, and only if you're 18 or over.
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { profile } from "@kissmet/engine";
import { Card, Rows, u } from "@/components/Ui";
import { PressableScale, SoundToggle, Starfield } from "@/components/motion";
import { Inlay } from "@/components/Ornament";
import { FACE } from "@/lib/face";
import { libidoRead } from "@/lib/libido";
import { toPerson } from "@/lib/pair";
import { HAND } from "@/lib/palm";
import { getMeProfile, getProfile, useProfiles } from "@/lib/profiles";
import { isAdult } from "@/lib/rooms";
import { ADULT_ONLY, SYSTEMS, systemRows, toThem, type SystemKey } from "@/lib/systems";
import { C, F, tint } from "@/lib/theme";

export default function SystemPage() {
  const insets = useSafeAreaInsets();
  const { k, id } = useLocalSearchParams<{ k?: string; id?: string }>();
  const { ready } = useProfiles();
  const saved = id ? getProfile(id) : getMeProfile();
  const isMe = !id || Boolean(saved?.isMe);
  const adult = Boolean(saved && isMe && isAdult(saved.draft.date));
  const shown = SYSTEMS.filter(([key]) => !ADULT_ONLY.has(key) || adult);
  const key: SystemKey = shown.some(([x]) => x === k) ? (k as SystemKey) : "west";

  // Cheap (well under a millisecond), so no memo needed.
  const p = saved ? profile(saved.draft.name, toPerson(saved.draft).birth) : null;

  if (ready && !saved) return <Redirect href={id ? "/people" : "/me"} />;

  const extra = saved ? {
    blood: saved.draft.blood,
    palm: saved.palm ? { title: HAND[saved.palm.reading.shape].title, verdict: saved.palm.reading.verdict } : undefined,
    face: saved.face ? { title: FACE[saved.face.reading.element].title, verdict: saved.face.reading.verdict } : undefined,
  } : {};
  const raw = !p ? [] : key === "libido" ? libidoRead(p.chart).rows : systemRows(key, p, extra, new Date().getFullYear());
  const rows = isMe ? raw : raw.map((r) => ({ title: toThem(r.title), text: toThem(r.text) }));
  const name = saved?.draft.name ?? "";
  const label = SYSTEMS.find(([x]) => x === key)![1];
  const params = id ? { id } : {};

  const empty: Record<string, { text: string; go: () => void; cta: string }> = {
    palm: { text: `No palm reading yet for ${isMe ? "you" : name}.`, go: () => router.push({ pathname: "/palm", params }), cta: "Read the palm ›" },
    face: { text: `No face reading yet for ${isMe ? "you" : name}.`, go: () => router.push({ pathname: "/face", params }), cta: "Read the face ›" },
    blood: { text: `Add ${isMe ? "your" : `${name}'s`} blood group to see this.`, go: () => router.push({ pathname: "/me", params }), cta: "Add it ›" },
  };

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={24} />
      <ScrollView contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 48 }]}>
        <View style={s.topBar}>
          <PressableScale onPress={() => router.back()} style={s.back} accessibilityLabel="Back">
            <Text style={s.backText}>‹</Text>
          </PressableScale>
          <Text style={s.topTitle}>{isMe ? "Know yourself" : `Know ${name}`}</Text>
          <SoundToggle style={s.back} />
        </View>

        <Text style={s.h1}>{label}</Text>
        <Text style={s.lede}>{isMe ? "Your" : `${name}'s`} detailed reading</Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {shown.map(([x, l]) => (
            <PressableScale
              key={x}
              onPress={() => router.setParams({ k: x })}
              style={[s.chip, x === key && s.chipOn]}
              selected={x === key}
              accessibilityLabel={l}
            >
              <Text style={[s.chipText, x === key && s.chipTextOn]}>{l}</Text>
            </PressableScale>
          ))}
        </ScrollView>

        <View style={{ gap: 14, marginTop: 12 }}>
          {!p ? null : rows.length ? (
            <Card key={key}>
              <Rows rows={rows} />
            </Card>
          ) : empty[key] ? (
            <Card key={key}>
              <Text style={u.body}>{empty[key].text}</Text>
              <PressableScale onPress={empty[key].go} style={s.link} accessibilityLabel={empty[key].cta}>
                <Text style={s.linkText}>{empty[key].cta}</Text>
              </PressableScale>
            </Card>
          ) : null}
          {key === "palm" && rows.length ? (
            <PressableScale onPress={() => router.push({ pathname: "/palm", params })} style={s.link} accessibilityLabel="See every line">
              <Text style={s.linkText}>See every line ›</Text>
            </PressableScale>
          ) : null}
          {key === "face" && rows.length ? (
            <PressableScale onPress={() => router.push({ pathname: "/face", params })} style={s.link} accessibilityLabel="See every feature">
              <Text style={s.linkText}>See every feature ›</Text>
            </PressableScale>
          ) : null}
          {(key === "intim" || key === "libido") && (
            <Text style={s.caveat}>Only on your own page, only for adults, and never shown to anyone else.</Text>
          )}
          <Text style={s.caveat}>
            {key === "west" && p && !p.bigThree.rising ? "Add a birth time for the rising sign. " : ""}For entertainment and reflection.
          </Text>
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
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 1, flexShrink: 1 },
  h1: { color: C.ink, fontSize: 28, fontFamily: F.displayBold },
  lede: { color: C.mute, fontSize: 18, lineHeight: 24, fontFamily: F.serif, marginTop: 4 },
  chips: { gap: 8, paddingVertical: 12 },
  chip: { borderColor: C.cardEdge, borderWidth: 1, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: tint(C.card, 0.6) },
  chipOn: { backgroundColor: C.rose, borderColor: C.rose },
  chipText: { color: C.ink, fontSize: 13, fontFamily: F.display },
  chipTextOn: { color: C.onAccent },
  link: { alignSelf: "flex-start", paddingVertical: 6 },
  linkText: { color: C.gold, fontSize: 14, fontFamily: F.display },
  caveat: { color: C.mute, fontSize: 12, textAlign: "center", marginTop: 4 },
});
