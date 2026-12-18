// "Beyond the stars": how palm, face and tarot readings move the match.
// Missing readings show a link to go and do them.
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import type { Person } from "@kissmet/engine";
import { PressableScale } from "@/components/motion";
import { beyond, latestTarotAbout, readingsFor, type Beyond } from "@/lib/beyond";
import { useProfiles } from "@/lib/profiles";
import { useTarotHistory } from "@/lib/tarotHistory";
import { C, F, tint } from "@/lib/theme";

/** Reads saved profiles and tarot, and works out the blended match. */
export function useBeyond(a: Person, b: Person, stars: number) {
  const { profiles } = useProfiles();
  const { items } = useTarotHistory();
  const r = readingsFor(profiles, { name: a.name, date: a.birth.date }, { name: b.name, date: b.birth.date });
  const data: Beyond = beyond({
    A: a.name, B: b.name, stars,
    palmA: r.palmA, palmB: r.palmB, faceA: r.faceA, faceB: r.faceB,
    tarot: latestTarotAbout(items, b.name),
  });
  return { data, idA: r.pa?.isMe ? undefined : r.pa?.id, idB: r.pb?.isMe ? undefined : r.pb?.id, hasA: Boolean(r.pa), hasB: Boolean(r.pb) };
}

export function BeyondCard({ a, b, stars }: { a: Person; b: Person; stars: number }) {
  const { data, idA, idB, hasA, hasB } = useBeyond(a, b, stars);
  const go = (id: "palm" | "face" | "tarot") => {
    if (id === "tarot") { router.push({ pathname: "/tarot", params: { spread: "bond", them: b.name } }); return; }
    // Read whoever is missing first. Unsaved people can't hold a reading, so send them to People.
    const part = id === "palm" ? data.parts[0] : data.parts[1];
    const missingA = part.missing?.includes(`${a.name}'s`) || part.missing?.includes("both");
    const [has, pid] = missingA ? [hasA, idA] : [hasB, idB];
    if (!has) { router.push("/people"); return; }
    router.push({ pathname: `/${id}`, params: pid ? { id: pid } : {} });
  };
  const moved = data.blended - data.stars;

  return (
    <View style={s.card}>
      <Text style={s.title}>Beyond the stars</Text>
      {data.used > 0 ? (
        <View style={s.scoreRow}>
          <Text style={s.score}>{data.blended}</Text>
          <Text style={s.small}>
            With {data.used === 3 ? "hands, faces and cards" : `${data.used} of 3 readings`}.{"\n"}
            Stars alone: {data.stars}{moved ? ` (${moved > 0 ? "+" : ""}${moved})` : ""}.
          </Text>
        </View>
      ) : (
        <Text style={s.small}>Read both your palms and faces, or pull cards about you two, and they’ll count toward your match.</Text>
      )}
      {data.parts.map((p) => (
        <View key={p.id} style={s.part}>
          <View style={s.head}>
            <Text style={s.label}>{p.title}</Text>
            {p.score !== null && <Text style={s.partScore}>{p.score}</Text>}
          </View>
          {p.lines.map((l) => <Text key={l} style={s.body}>{l}</Text>)}
          {p.missing ? (
            <PressableScale onPress={() => go(p.id)} style={s.link} accessibilityLabel={p.missing}>
              <Text style={s.linkText}>{p.missing} ›</Text>
            </PressableScale>
          ) : null}
        </View>
      ))}
      <Text style={s.small}>Readings count for up to 30% of this score, so the stars still lead.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 12 },
  title: { color: C.rose, fontSize: 16, fontFamily: F.display, letterSpacing: 1 },
  scoreRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  score: { color: C.gold, fontSize: 44, fontFamily: F.displayBold },
  part: { gap: 6, borderLeftColor: C.cardEdge, borderLeftWidth: 2, paddingLeft: 12 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { color: C.gold, fontSize: 12, fontFamily: F.display, letterSpacing: 1.5 },
  partScore: { color: C.gold, fontSize: 15, fontFamily: F.displayBold },
  body: { color: C.ink, fontSize: 15, lineHeight: 22 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19, flexShrink: 1 },
  link: { alignSelf: "flex-start", paddingVertical: 4 },
  linkText: { color: C.gold, fontSize: 14, fontFamily: F.display, letterSpacing: 0.5 },
});

