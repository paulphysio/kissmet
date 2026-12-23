// A private chat between two people who both joined Kissmet. Messages delete
// themselves after 24 hours; either person can delete the whole chat for both.
// Also where each person says yes or no to the intimacy section.
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import { FadeIn, PressableScale, SoundToggle, Starfield, oops, success, tap, thud } from "@/components/motion";
import { sfx } from "@/lib/sound";
import { Inlay } from "@/components/Ornament";
import { confirmDelete } from "@/lib/confirm";
import { useProfiles } from "@/lib/profiles";
import {
  getRoom, inviteLink, leaveRoom, linkRoom, roomState, RoomError, sendMessage, setOptIn, useRooms, type RoomView,
} from "@/lib/rooms";
import { C, F, tint } from "@/lib/theme";

type Msg = RoomView["messages"][number];
const POLL_MS = 3000;
const time = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

export default function Chat() {
  const insets = useSafeAreaInsets();
  const { room: roomId } = useLocalSearchParams<{ room?: string }>();
  const { ready } = useRooms();
  const { profiles } = useProfiles();
  const room = roomId ? getRoom(roomId) : undefined;
  const [view, setView] = useState<RoomView | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const since = useRef(0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const merge = useCallback((v: RoomView) => {
    setView(v);
    if (v.messages.length) {
      since.current = Math.max(since.current, ...v.messages.map((m) => m.at));
      setMsgs((old) => {
        const seen = new Set(old.map((m) => m.id));
        const cut = Date.now() - v.expiresAfterMs;
        if (old.length && v.messages.some((m) => !m.mine && !seen.has(m.id))) sfx("message");
        return [...old, ...v.messages.filter((m) => !seen.has(m.id))].filter((m) => m.at > cut);
      });
    }
  }, []);

  useEffect(() => {
    if (!room) return;
    let live = true;
    const tick = () => roomState(room, since.current)
      .then((v) => { if (live) { merge(v); setErr(""); } })
      .catch((e) => { if (live) setErr(e instanceof RoomError ? e.message : "Can't reach Kissmet."); });
    tick();
    const t = setInterval(tick, POLL_MS);
    return () => { live = false; clearInterval(t); };
    // Only restart polling when the room changes, not on every local update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.room, merge]);

  if (ready && !room) return <Redirect href="/" />;
  if (!room) return <View style={s.root} />;

  const partner = view?.them.joined ? view.them.name : room.partner ?? "them";
  const link = inviteLink(room);
  const linked = profiles.find((p) => p.id === room.profileId);
  const others = profiles.filter((p) => !p.isMe);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setBusy(true);
    try {
      merge(await sendMessage(room, text));
      setInput("");
      tap();
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    } catch (e) { oops(); setErr(e instanceof RoomError ? e.message : "Couldn't send."); }
    setBusy(false);
  };

  const shareInvite = async () => {
    const message = `Join me in a private chat on Kissmet: ${link}`;
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && typeof navigator.share !== "function") throw new Error("no share");
      await Share.share({ message });
    } catch {
      await Clipboard.setStringAsync(link);
      setNote("Link copied. Paste it to them.");
    }
  };

  const toggleIntimacy = async () => {
    if (!view || busy) return;
    setBusy(true);
    try { merge(await setOptIn(room, !view.me.optIn)); success(); } catch (e) { oops(); setErr(e instanceof RoomError ? e.message : "Couldn't save that."); }
    setBusy(false);
  };

  const remove = () => confirmDelete(
    "Delete this chat for both of you?",
    `Every message is deleted, for you and ${partner}, and the intimacy section locks again. This can't be undone.`,
    "Delete chat",
    async () => {
      thud();
      try { await leaveRoom(room); router.back(); } catch (e) { oops(); setErr(e instanceof RoomError ? e.message : "Couldn't delete it. Try again."); }
    },
  );

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Inlay />
      <Starfield count={18} />
      <View style={[s.topBar, { paddingTop: insets.top + 8 }]}>
        <PressableScale onPress={() => router.back()} style={s.back} accessibilityLabel="Back">
          <Text style={s.backText}>‹</Text>
        </PressableScale>
        <Text style={s.topTitle} numberOfLines={1}>Private chat · {partner}</Text>
        <SoundToggle style={s.back} />
      </View>

      <ScrollView ref={scroll} contentContainerStyle={s.page} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
        {view && !view.them.joined && link ? (
          <FadeIn>
            <View style={s.card}>
              <Text style={s.title}>Invite {partner}</Text>
              <Text style={s.small}>Send them this link. It works once, for one person, so only send it to {partner}.</Text>
              <Text selectable style={s.linkText} accessibilityLabel="Invite link">{link}</Text>
              <PressableScale onPress={shareInvite} style={s.cta} accessibilityLabel="Send the invite">
                <Text style={s.ctaText}>Send the invite</Text>
              </PressableScale>
              {note ? <Text style={s.note}>{note}</Text> : null}
            </View>
          </FadeIn>
        ) : null}

        {view && view.them.joined && !linked && others.length > 0 ? (
          <View style={s.card}>
            <Text style={s.small}>Which of your people is {partner}? This links the chat to their match on this phone.</Text>
            <View style={s.chips}>
              {others.map((p) => (
                <PressableScale key={p.id} onPress={() => linkRoom(room.room, p.id)} style={s.chip} accessibilityLabel={`${partner} is ${p.draft.name}`}>
                  <Text style={s.chipText}>{p.draft.name}</Text>
                </PressableScale>
              ))}
            </View>
          </View>
        ) : null}

        <Text style={s.small}>Messages delete themselves after 24 hours.</Text>
        {msgs.map((m) => (
          <View key={m.id} style={[s.bubble, m.mine ? s.mine : s.theirs]}>
            <Text style={s.msg}>{m.text}</Text>
            <Text style={s.at}>{time(m.at)}</Text>
          </View>
        ))}
        {view?.them.joined && msgs.length === 0 ? <Text style={s.empty}>No messages yet. Say hello.</Text> : null}

        {view ? (
          <View style={[s.card, { marginTop: 18 }]}>
            <Text style={s.title}>Sex & intimacy section</Text>
            {!view.me.adult ? (
              <Text style={s.small}>Only for people 18 or over, so it stays locked for you.</Text>
            ) : (
              <>
                <Text style={s.small}>
                  {view.intimacy
                    ? `Unlocked: you both said yes. Find it in your full report with ${partner}.`
                    : "It unlocks only if you both say yes. You can change your mind at any time, and it locks again straight away."}
                </Text>
                <PressableScale onPress={toggleIntimacy} disabled={busy} selected={view.me.optIn} style={[s.chip, view.me.optIn && s.chipOn]}
                  accessibilityLabel={view.me.optIn ? "I'm open to it. Tap to say no" : "Say yes to the intimacy section"}>
                  <Text style={[s.chipText, view.me.optIn && s.chipTextOn]}>{view.me.optIn ? "✓ I’m open to it" : "I’m open to it"}</Text>
                </PressableScale>
              </>
            )}
          </View>
        ) : null}

        <PressableScale onPress={remove} style={s.wipe} accessibilityLabel="Delete this chat for both of us">
          <Text style={s.wipeText}>Delete this chat for both of us</Text>
        </PressableScale>
      </ScrollView>

      {err ? <Text style={s.err}>{err}</Text> : null}
      <View style={[s.inputRow, { paddingBottom: insets.bottom + 10 }]}>
        <TextInput
          style={s.input}
          value={input}
          onChangeText={(t) => setInput(t.slice(0, 1000))}
          placeholder={view?.them.joined ? `Message ${partner}…` : `Waiting for ${partner} to join…`}
          placeholderTextColor={C.mute}
          editable={Boolean(view?.them.joined)}
          onSubmitEditing={send}
          accessibilityLabel="Message"
        />
        <PressableScale onPress={send} disabled={!input.trim() || busy || !view?.them.joined} style={s.send} accessibilityLabel="Send">
          <Text style={s.sendText}>Send</Text>
        </PressableScale>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 6 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 1, flexShrink: 1 },
  page: { paddingHorizontal: 16, paddingBottom: 20, gap: 10 },
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  title: { color: C.gold, fontSize: 16, fontFamily: F.display, letterSpacing: 1 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19, textAlign: "center" },
  linkText: { color: C.ink, fontSize: 12, backgroundColor: tint(C.bg, 0.6), padding: 10, borderRadius: 10 },
  cta: { backgroundColor: C.rose, borderRadius: 14, paddingVertical: 13, alignItems: "center" },
  ctaText: { color: C.onAccent, fontSize: 15, fontFamily: F.display, letterSpacing: 1 },
  note: { color: C.gold, fontSize: 13, textAlign: "center" },
  bubble: { maxWidth: "82%", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  mine: { alignSelf: "flex-end", backgroundColor: tint(C.rose, 0.28), borderBottomRightRadius: 4 },
  theirs: { alignSelf: "flex-start", backgroundColor: tint(C.card, 0.95), borderColor: C.cardEdge, borderWidth: 1, borderBottomLeftRadius: 4 },
  msg: { color: C.ink, fontSize: 15, lineHeight: 21 },
  at: { color: C.mute, fontSize: 10, alignSelf: "flex-end" },
  empty: { color: C.mute, fontSize: 14, textAlign: "center", padding: 16 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
  chip: { alignSelf: "center", borderColor: C.cardEdge, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9 },
  chipOn: { borderColor: C.rose, backgroundColor: tint(C.rose, 0.16) },
  chipText: { color: C.mute, fontSize: 14, fontFamily: F.display },
  chipTextOn: { color: C.gold },
  wipe: { alignSelf: "center", paddingVertical: 14, paddingHorizontal: 20 },
  wipeText: { color: C.warn, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  err: { color: C.warn, fontSize: 13, textAlign: "center", paddingHorizontal: 16 },
  inputRow: { flexDirection: "row", gap: 8, paddingHorizontal: 12, paddingTop: 8, borderTopColor: C.cardEdge, borderTopWidth: 1, backgroundColor: C.bg },
  input: { flex: 1, color: C.ink, backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  send: { backgroundColor: C.rose, borderRadius: 14, paddingHorizontal: 16, justifyContent: "center" },
  sendText: { color: C.onAccent, fontSize: 14, fontFamily: F.display },
});
