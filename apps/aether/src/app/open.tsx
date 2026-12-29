// Where a gift link lands: show who it's from and the note, then rip it.
import { Platform, StyleSheet, View } from "react-native";
import { Text } from "@/components/text";
import { router, useLocalSearchParams } from "expo-router";
import { SIGNS, type Sign } from "@kissmet/engine";
import { Em, FadeIn, H1, Page, u } from "@/components/ui";
import { Cta, p } from "@/components/packs";
import { Pack3D } from "@/three/Pack3D";
import { findPull, usePulls } from "@/lib/pulls";
import { short } from "@/lib/solana";
import { A, C, F, H } from "@/lib/theme";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function Open() {
  const q = useLocalSearchParams();
  const { ready } = usePulls();
  const sign = (SIGNS as readonly string[]).includes(one(q.s)) ? (one(q.s) as Sign) : null;
  const tier = one(q.t);
  const sig = one(q.sig);
  const n = one(q.n);
  const to = one(q.to);
  const note = one(q.note);
  const from = one(q.from);
  const opened = ready && findPull(sig || `pgift-${n}`);

  if (!sign || !tier || !n) {
    return (
      <Page title="Lì xì">
        <Text style={u.body}>This gift link looks broken. Ask the sender to share it again.</Text>
        <Cta onPress={() => router.replace("/packs")}>See the packs</Cta>
      </Page>
    );
  }

  const go = () => router.replace({ pathname: "/pull", params: { mode: "gift", sign, tier, sig, k: one(q.k), n, from, note, l: one(q.l), b: one(q.b) } });

  return (
    <Page title="Lì xì">
      <FadeIn style={s.center}>
        <View style={s.badge}><View style={[s.dot, { backgroundColor: sig ? A.up : C.faint }]} /><Text style={p.tag}>{sig ? "Paid on devnet" : "Practice gift"}</Text></View>
        <H1 style={{ textAlign: "center" }}>{to ? `${to},\n` : ""}<Em>you got a lì xì.</Em></H1>
        <Text style={[u.small, { textAlign: "center" }]}>From {from ? short(from) : "a friend"} · a ${tier} {sign} pack</Text>
      </FadeIn>
      <FadeIn delay={120} style={s.stage}>
        <View pointerEvents="none" style={[s.halo, Platform.OS === "web" ? ({ filter: "blur(60px)" } as object) : null]} />
        <Pack3D sign={sign} height={340} fallbackW={190} shake={!opened} />
      </FadeIn>
      {note ? (
        <FadeIn delay={200} style={s.noteCard}>
          <Text style={s.note}>“{note}”</Text>
        </FadeIn>
      ) : null}
      <FadeIn delay={260} style={{ gap: 10 }}>
        <Cta onPress={go}>{opened ? "See what was inside" : "Open it"}</Cta>
        <Text style={[p.faint, { textAlign: "center" }]}>Devnet demo with test tokens. No wallet needed to open.</Text>
      </FadeIn>
    </Page>
  );
}

const s = StyleSheet.create({
  center: { alignItems: "center", gap: 14, paddingTop: 8 },
  badge: { flexDirection: "row", alignItems: "center", gap: 8, borderColor: H.line, borderWidth: 1, borderRadius: 3, paddingHorizontal: 12, paddingVertical: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  stage: { alignItems: "center", justifyContent: "center", height: 330 },
  halo: { position: "absolute", width: 300, height: 300, borderRadius: 150, backgroundColor: A.gold, opacity: 0.1 },
  noteCard: { borderColor: "rgba(167,139,250,0.4)", borderWidth: 1, borderRadius: 3, padding: 22, backgroundColor: "rgba(124,92,255,0.08)" },
  note: { color: C.ink, fontSize: 22, fontFamily: F.serif, fontStyle: "italic", lineHeight: 29, textAlign: "center" },
});
