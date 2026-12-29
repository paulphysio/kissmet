// How pulls are fair, and a check of one pull: re-draw it from its devnet
// signature and re-read the payment from the chain.
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { Text } from "@/components/text";
import { useLocalSearchParams } from "expo-router";
import { Card, Em, FadeIn, H1, Page, Rows, u } from "@/components/ui";
import { Ghost, MONO, OddsPanel } from "@/components/packs";
import { drawExact, drawPull, EV, seedFrom } from "@/lib/gacha";
import { findPull, usePulls } from "@/lib/pulls";
import { parseMemo } from "@/lib/memo";
import { b58decode, checkPayment, explorerTx, LAMPORTS_PER_USD } from "@/lib/solana";
import { A, C } from "@/lib/theme";

const CODE = "https://github.com/paulphysio/kissmet/blob/main/apps/aether/src/lib/gacha.ts";

export default function Verify() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  usePulls();
  const sp = id ? findPull(id) : null;
  const [chain, setChain] = useState("");

  let redraw: "match" | "mismatch" | null = null;
  if (sp?.sig) {
    const seed = seedFrom(b58decode(sp.sig), sp.sign, sp.tier);
    // The basket comes from the memo the payment carried, the same way the payout server reads it.
    const pick = sp.memo ? parseMemo(sp.memo)?.pick ?? null : sp.pick ?? null;
    const again = sp.kind === "exact" ? drawExact(seed, sp.sign, sp.tier, pick) : drawPull(seed, sp.sign, sp.tier, pick);
    redraw = JSON.stringify(again) === JSON.stringify(sp.pull) ? "match" : "mismatch";
  }

  const check = async () => {
    if (!sp?.sig || !sp.memo) return;
    setChain("Reading devnet…");
    try {
      const r = await checkPayment(sp.sig, sp.memo, sp.tier * LAMPORTS_PER_USD);
      setChain(r.ok ? `Paid ${(r.lamports! / 1e9).toFixed(2)} devnet SOL to the Aether treasury, memo “${r.memo}”. ✓` : `Problem: ${r.reason}`);
    } catch (e) {
      setChain(e instanceof Error ? e.message : "Couldn’t reach devnet.");
    }
  };

  return (
    <Page title="Verify">
      <FadeIn><H1>How pulls <Em>stay fair.</Em></H1></FadeIn>
      <Card title="The method" delay={60}>
        <Rows rows={[
          { title: "1. You pay first", text: "Your payment goes on devnet with a memo naming the sign, the pack size, a random code, your lucky number and today's three stocks." },
          { title: "2. The signature is the dice", text: "Once it’s confirmed, the seed is SHA-256 of the transaction signature plus the sign and pack size. Nobody, us included, knows the signature before your wallet signs." },
          { title: "3. Anyone can re-run it", text: "The same seed always gives the same pull. The odds below never change, and are the same for every sign." },
        ]} />
        <Text style={s.link} onPress={() => Linking.openURL(CODE)} accessibilityRole="link">Read the draw code on GitHub ↗</Text>
        <Text style={u.small}>For mainnet we’d switch the dice to on-chain verifiable randomness (MagicBlock or ORAO VRF).</Text>
      </Card>

      {sp ? (
        <Card title="This pull" delay={120}>
          {sp.sig ? (
            <View style={{ gap: 10 }}>
              <Text style={[s.mono, MONO]} selectable>signature {sp.sig}</Text>
              <Text style={[s.mono, MONO]} selectable>seed {sp.pull.seed}</Text>
              <Text style={[u.body, { color: redraw === "match" ? A.up : A.down }]}>
                {redraw === "match" ? `Re-drawn on this device: same result (${sp.pull.rarity}, $${sp.pull.total.toFixed(2)}). ✓` : "Re-drawing gave a different result. Something is wrong."}
              </Text>
              {sp.memo ? <Ghost onPress={check}>Check the payment on devnet</Ghost> : null}
              {chain ? <Text style={u.small}>{chain}</Text> : null}
              <Text style={s.link} onPress={() => Linking.openURL(explorerTx(sp.sig!))} accessibilityRole="link">Open in Solana Explorer ↗</Text>
            </View>
          ) : (
            <Text style={u.body}>This was a practice pull, drawn from random numbers on your device with no payment, so there’s nothing on chain to check.</Text>
          )}
        </Card>
      ) : null}

      <FadeIn delay={180}><OddsPanel tier={sp?.tier ?? 10} /></FadeIn>
      <Text style={[u.small, { textAlign: "center" }]}>Packs pay back {Math.round(EV * 100)}% on average. Most pulls are worth less than the pack price.</Text>
    </Page>
  );
}

const s = StyleSheet.create({
  mono: { color: C.mute, fontSize: 11 },
  link: { color: A.gold, fontSize: 13 },
});
