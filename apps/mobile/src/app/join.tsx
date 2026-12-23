// Opened from an invite link: kissmet.expo.app/join?r=<room>&i=<invite>.
// You need your own details saved first (for your codename and the 18+ check).
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FadeIn, PressableScale, oops, Shine, Starfield, success } from "@/components/motion";
import { Inlay } from "@/components/Ornament";
import { useProfiles } from "@/lib/profiles";
import { joinRoom, parseInvite, ROOMS_ON, RoomError } from "@/lib/rooms";
import { C, F, tint } from "@/lib/theme";

export default function Join() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ r?: string; i?: string }>();
  const invite = parseInvite(params.r, params.i);
  const { ready, profiles } = useProfiles();
  const me = profiles.find((p) => p.isMe);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const join = async () => {
    if (!invite || !me || busy) return;
    setBusy(true);
    setErr("");
    try {
      const r = await joinRoom({ ...invite, myName: me.draft.name, myBirthDate: me.draft.date });
      success();
      router.replace({ pathname: "/chat", params: { room: r.room } });
    } catch (e) {
      oops();
      setErr(e instanceof RoomError ? e.message : "Couldn't join. Try again.");
      setBusy(false);
    }
  };

  let body: React.ReactNode;
  if (!ROOMS_ON) body = <Text style={s.body}>Private chats aren’t switched on yet. Try the link again soon.</Text>;
  else if (!invite) body = <Text style={s.body}>This invite link looks broken. Ask them to send it again.</Text>;
  else if (!ready) body = null;
  else if (!me) {
    body = (
      <>
        <Text style={s.body}>Someone invited you to a private chat on Kissmet. First, add your own details: a codename, your birth date and place.</Text>
        <PressableScale onPress={() => router.push("/me")} style={s.cta} accessibilityLabel="Add yourself">
          <Shine /><Text style={s.ctaText}>Add yourself</Text>
        </PressableScale>
        <Text style={s.small}>Then come back to this page to join.</Text>
      </>
    );
  } else {
    body = (
      <>
        <Text style={s.body}>Someone invited you to a private chat on Kissmet. You’ll appear as {me.draft.name}.</Text>
        <Text style={s.small}>Messages delete themselves after 24 hours, and either of you can delete the whole chat at any time. Your birth details stay on your phone.</Text>
        <PressableScale onPress={join} disabled={busy} style={s.cta} accessibilityLabel="Join the chat">
          <Shine /><Text style={s.ctaText}>{busy ? "Joining…" : "Join the chat"}</Text>
        </PressableScale>
      </>
    );
  }

  return (
    <View style={[s.root, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 20 }]}>
      <Inlay />
      <Starfield count={24} />
      <FadeIn style={s.card}>
        <Text style={s.title}>A private invite</Text>
        {body}
        {err ? <Text style={s.err}>{err}</Text> : null}
        <PressableScale onPress={() => router.replace("/")} style={s.home} accessibilityLabel="Go to Kissmet">
          <Text style={s.homeText}>Go to Kissmet</Text>
        </PressableScale>
      </FadeIn>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 16 },
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 18, gap: 14 },
  title: { color: C.gold, fontSize: 22, fontFamily: F.displayBold, textAlign: "center" },
  body: { color: C.ink, fontSize: 16, lineHeight: 23, textAlign: "center" },
  small: { color: C.mute, fontSize: 13, lineHeight: 19, textAlign: "center" },
  err: { color: C.warn, fontSize: 13, textAlign: "center" },
  cta: { backgroundColor: C.rose, borderRadius: 16, overflow: "hidden", paddingVertical: 16, alignItems: "center" },
  ctaText: { color: C.onAccent, fontSize: 16, fontFamily: F.displayBold, letterSpacing: 1 },
  home: { alignSelf: "center", paddingVertical: 8 },
  homeText: { color: C.mute, fontSize: 13, fontFamily: F.display },
});
