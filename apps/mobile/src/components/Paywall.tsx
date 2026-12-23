// Shown instead of the full report or synastry when payments are on and this
// match isn't unlocked yet.
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { oops, PressableScale, Shine } from "@/components/motion";
import { keepPairForCheckout } from "@/lib/pair";
import { PayError, priceText, startCheckout, type ServerInfo } from "@/lib/premium";
import { C, F, tint } from "@/lib/theme";

export function Paywall({ what, pair, info, names }: { what: string; pair: string; info: ServerInfo | null; names: string }) {
  const [busy, setBusy] = useState<"premium" | "report" | null>(null);
  const [err, setErr] = useState("");
  const go = async (plan: "premium" | "report") => {
    if (busy) return;
    setBusy(plan); setErr("");
    try { await keepPairForCheckout(); await startCheckout(plan, plan === "report" ? pair : undefined); }
    catch (e) { oops(); setErr(e instanceof PayError ? e.message : "Couldn't open checkout."); setBusy(null); }
  };
  const pay = info?.pay;
  return (
    <View style={s.card}>
      <Text style={s.title}>Unlock {what}</Text>
      <Text style={s.body}>The match score, five readings and daily notes stay free. The full report and synastry for {names} are part of Premium.</Text>
      {pay?.premium ? (
        <PressableScale onPress={() => go("premium")} disabled={Boolean(busy)} style={s.cta} accessibilityLabel="Get Premium">
          <Shine /><Text style={s.ctaText}>{busy === "premium" ? "Opening checkout…" : `Premium · ${priceText(pay.premium)}`}</Text>
          <Text style={s.ctaSub}>Every report, every match. Cancel any time.</Text>
        </PressableScale>
      ) : null}
      {pay?.report ? (
        <PressableScale onPress={() => go("report")} disabled={Boolean(busy)} style={s.alt} accessibilityLabel="Unlock just this match">
          <Text style={s.altText}>{busy === "report" ? "Opening checkout…" : `Just this match · ${priceText(pay.report)}`}</Text>
        </PressableScale>
      ) : null}
      {err ? <Text style={s.err}>{err}</Text> : null}
      <Text style={s.small}>Secure payment by Stripe. Kissmet never sees your card.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.gold, borderWidth: 1, borderRadius: 18, padding: 18, gap: 12 },
  title: { color: C.gold, fontSize: 20, fontFamily: F.displayBold, textAlign: "center" },
  body: { color: C.ink, fontSize: 15, lineHeight: 22, textAlign: "center" },
  cta: { backgroundColor: C.rose, borderRadius: 16, overflow: "hidden", paddingVertical: 14, alignItems: "center", gap: 2 },
  ctaText: { color: C.onAccent, fontSize: 16, fontFamily: F.displayBold, letterSpacing: 0.5 },
  ctaSub: { color: C.onAccent, fontSize: 12, opacity: 0.8 },
  alt: { borderColor: C.rose, borderWidth: 1, borderRadius: 16, paddingVertical: 13, alignItems: "center" },
  altText: { color: C.gold, fontSize: 15, fontFamily: F.display },
  err: { color: C.warn, fontSize: 13, textAlign: "center" },
  small: { color: C.mute, fontSize: 12, textAlign: "center" },
});
