// Where a gift link lands: show who it's from and the note, then rip it.
import { StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SIGNS, type Sign } from "@kissmet/engine";
import { FadeIn, H1, Page, u } from "@/components/ui";
import { Cta, Envelope, MONO, p } from "@/components/packs";
import { findPull, usePulls } from "@/lib/pulls";
import { short } from "@/lib/solana";
import { W } from "@/lib/theme";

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

  const go = () => router.replace({ pathname: "/pull", params: { mode: "gift", sign, tier, sig, k: one(q.k), n, from, note } });

  return (
    <Page title="Lì xì">
      <FadeIn style={s.center}>
        <Text style={[s.kicker, MONO]}>{sig ? "PAID ON DEVNET" : "PRACTICE GIFT"}</Text>
        <H1 style={{ textAlign: "center" }}>{to ? `${to}, ` : ""}you got a lì xì!</H1>
        <Text style={[u.small, { textAlign: "center" }]}>From {from ? short(from) : "a friend"} · a ${tier} {sign} pack</Text>
        <Envelope sign={sign} w={170} label="LÌ XÌ · 2027" shake={!opened} />
      </FadeIn>
      {note ? (
        <FadeIn delay={120} style={[p.glassCard, { borderColor: W.red }]}>
          <Text style={u.body}>“{note}”</Text>
        </FadeIn>
      ) : null}
      <FadeIn delay={200} style={{ gap: 10 }}>
        <Cta onPress={go} color={W.gold}>{opened ? "See what was inside" : "Open it"}</Cta>
        <Text style={[p.faint, { textAlign: "center" }]}>Devnet demo with test tokens. No wallet needed to open.</Text>
      </FadeIn>
      <View style={{ height: 8 }} />
    </Page>
  );
}

const s = StyleSheet.create({
  center: { alignItems: "center", gap: 12 },
  kicker: { color: W.gold, fontSize: 11, letterSpacing: 2 },
});
