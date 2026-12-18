// Share a match card: a preview of the image, a share (or save) button, and a
// clear note about what's on it. Opened from the match result.
import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { compatibility } from "@kissmet/engine";
import { FadeIn, PressableScale, Shine, SoundToggle, Starfield, success } from "@/components/motion";
import { Inlay } from "@/components/Ornament";
import { getPair } from "@/lib/pair";
import { cardData } from "@/lib/shareCard";
import { useShareCard, type ShareResult } from "@/lib/shareImage";
import { C, F, tint } from "@/lib/theme";

const NOTE: Record<ShareResult, string> = {
  shared: "Shared.",
  saved: "Saved to your downloads. Post it anywhere.",
  cancelled: "",
  unavailable: "Sharing isn't available on this device.",
  failed: "Couldn't make the image. Try again in a moment.",
};

export default function Share() {
  const insets = useSafeAreaInsets();
  const [pair] = useState(getPair);
  const d = useMemo(() => {
    if (!pair) return null;
    try { return cardData(compatibility(pair.a, pair.b)); } catch { return null; }
  }, [pair]);
  const card = useShareCard(d);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  if (!pair) return <Redirect href="/" />;

  const go = async () => {
    if (busy || !card.ready) return;
    setBusy(true);
    const r = await card.share();
    setBusy(false);
    if (r === "shared" || r === "saved") success();
    setNote(NOTE[r]);
  };

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={24} />
      <ScrollView contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }]}>
        <View style={s.topBar}>
          <PressableScale onPress={() => router.back()} style={s.back} accessibilityLabel="Back">
            <Text style={s.backText}>‹</Text>
          </PressableScale>
          <Text style={s.topTitle}>Share your match</Text>
          <SoundToggle style={s.back} />
        </View>

        <FadeIn delay={60}>
          <View style={s.preview}>{card.preview}</View>
        </FadeIn>

        <FadeIn delay={200} style={{ gap: 12 }}>
          <PressableScale onPress={go} disabled={!card.ready || busy} style={s.cta} accessibilityLabel={card.action}>
            <Shine /><Text style={s.ctaText}>{!card.ready ? "Making your card…" : busy ? "One moment…" : card.action}</Text>
          </PressableScale>
          {note ? <Text style={s.note}>{note}</Text> : null}
          <Text style={s.small}>
            Only your codenames, the scores and one line go on the card. No birth dates, times or places.
            {d && d.B ? ` Check ${d.B} is happy to be on it before you post.` : ""}
          </Text>
        </FadeIn>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 16, gap: 18 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  preview: { alignSelf: "center", borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: C.cardEdge, backgroundColor: C.bg },
  cta: { backgroundColor: C.rose, borderRadius: 16, paddingVertical: 16, alignItems: "center", overflow: "hidden" },
  ctaText: { color: C.onAccent, fontSize: 16, fontFamily: F.display, letterSpacing: 1 },
  note: { color: C.gold, fontSize: 14, textAlign: "center" },
  small: { color: C.mute, fontSize: 13, lineHeight: 19, textAlign: "center", paddingHorizontal: 8, backgroundColor: tint(C.bg, 0) },
});
