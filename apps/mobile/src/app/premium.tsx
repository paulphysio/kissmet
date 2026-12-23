// Premium: what you get, and where Stripe sends you back after paying
// (/premium?session_id=...) or cancelling (/premium?cancelled=1).
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FadeIn, PressableScale, Shine, SoundToggle, oops, Starfield, success } from "@/components/motion";
import { Inlay } from "@/components/Ornament";
import { restorePairAfterCheckout } from "@/lib/pair";
import { finishCheckout, PayError, priceText, startCheckout, useAccess } from "@/lib/premium";
import { C, F, tint } from "@/lib/theme";

const FREE = ["Match score and the five readings", "Western, Vedic, BaZi, numerology, blood group", "Daily notes and best dates", "Witchy quiz, palm, face and tarot", "Share cards and private chats"];
const PAID = ["The full report: how you two show up", "Full synastry, every link in plain words", "For every match you read"];

export default function Premium() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ session_id?: string; cancelled?: string }>();
  const access = useAccess(null);
  const [state, setState] = useState<"idle" | "checking" | "done" | "error">(params.session_id ? "checking" : "idle");
  const [msg, setMsg] = useState(params.cancelled ? "Payment cancelled. Nothing was charged." : "");
  const [busy, setBusy] = useState(false);
  const [backToReport, setBackToReport] = useState(false);

  useEffect(() => {
    if (!params.session_id) return;
    let live = true;
    finishCheckout(params.session_id)
      .then(async (p) => { const had = await restorePairAfterCheckout(); if (!live) return; setBackToReport(had); success(); setState("done"); setMsg(p.plan === "premium" ? "Premium is on. Thank you!" : "That match is unlocked. Thank you!"); })
      .catch((e) => { if (!live) return; oops(); setState("error"); setMsg(e instanceof PayError ? e.message : "Couldn't confirm the payment."); });
    return () => { live = false; };
  }, [params.session_id]);

  const buy = async () => {
    if (busy) return;
    setBusy(true); setMsg("");
    try { await startCheckout("premium"); } catch (e) { oops(); setMsg(e instanceof PayError ? e.message : "Couldn't open checkout."); setBusy(false); }
  };
  const pay = access.info?.pay;

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={26} />
      <ScrollView contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }]}>
        <View style={s.topBar}>
          <PressableScale onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={s.back} accessibilityLabel="Back">
            <Text style={s.backText}>‹</Text>
          </PressableScale>
          <Text style={s.topTitle}>Premium</Text>
          <SoundToggle style={s.back} />
        </View>

        {msg ? <Text style={[s.msg, state === "error" && { color: C.warn }]}>{state === "checking" ? "Confirming your payment…" : msg}</Text>
          : state === "checking" ? <Text style={s.msg}>Confirming your payment…</Text> : null}

        <FadeIn style={{ gap: 14 }}>
          <View style={s.card}>
            <Text style={s.title}>Free, always</Text>
            {FREE.map((x) => <Text key={x} style={s.body}>✓ {x}</Text>)}
          </View>
          <View style={[s.card, s.gold]}>
            <Text style={s.title}>Premium</Text>
            {PAID.map((x) => <Text key={x} style={s.body}>✦ {x}</Text>)}
            {access.premium ? (
              <Text style={s.on}>You have Premium.</Text>
            ) : pay?.premium ? (
              <PressableScale onPress={buy} disabled={busy} style={s.cta} accessibilityLabel="Get Premium">
                <Shine /><Text style={s.ctaText}>{busy ? "Opening checkout…" : `Get Premium · ${priceText(pay.premium)}`}</Text>
              </PressableScale>
            ) : (
              <Text style={s.small}>Not on sale yet. Everything is free while Kissmet is in testing.</Text>
            )}
            {pay?.report ? <Text style={s.small}>Or unlock a single match for {priceText(pay.report)} from its report.</Text> : null}
          </View>
          <Text style={s.small}>Payments by Stripe. Kissmet never sees your card. Cancel any time from the receipt email.</Text>
          <PressableScale onPress={() => router.push("/privacy")} style={{ alignSelf: "center", paddingVertical: 8 }} accessibilityLabel="Privacy and rules"><Text style={{ color: C.mute, fontSize: 13, textDecorationLine: "underline" }}>Privacy and rules</Text></PressableScale>
          {state === "done" && backToReport && (
            <PressableScale onPress={() => router.replace("/report")} style={s.cta} accessibilityLabel="Open your report">
              <Shine /><Text style={s.ctaText}>Open your report</Text>
            </PressableScale>
          )}
          {state === "done" && (
            <PressableScale onPress={() => router.replace("/")} style={s.alt} accessibilityLabel="Back to Kissmet">
              <Text style={s.altText}>Back to Kissmet</Text>
            </PressableScale>
          )}
        </FadeIn>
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
  msg: { color: C.gold, fontSize: 15, textAlign: "center" },
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 8 },
  gold: { borderColor: C.gold },
  title: { color: C.gold, fontSize: 18, fontFamily: F.displayBold },
  body: { color: C.ink, fontSize: 15, lineHeight: 22 },
  on: { color: C.good, fontSize: 15, fontFamily: F.display },
  small: { color: C.mute, fontSize: 13, lineHeight: 19, textAlign: "center" },
  cta: { backgroundColor: C.rose, borderRadius: 16, overflow: "hidden", paddingVertical: 15, alignItems: "center", marginTop: 6 },
  ctaText: { color: C.onAccent, fontSize: 16, fontFamily: F.displayBold },
  alt: { alignSelf: "center", paddingVertical: 10 },
  altText: { color: C.gold, fontSize: 14, fontFamily: F.display },
});
