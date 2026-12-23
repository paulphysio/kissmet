// "Private chat with them": opens the chat for this person, or makes one.
import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { router } from "expo-router";
import { oops, PressableScale } from "@/components/motion";
import { findProfile } from "@/lib/beyond";
import { getMeProfile, useProfiles } from "@/lib/profiles";
import { createRoom, roomForProfile, ROOMS_ON, RoomError, useRooms } from "@/lib/rooms";
import { C, F } from "@/lib/theme";

export function ChatLink({ name, date, style }: { name: string; date: string; style?: object }) {
  const { profiles } = useProfiles();
  useRooms();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const them = findProfile(profiles.filter((p) => !p.isMe), name, date);
  const existing = them ? roomForProfile(them.id) : undefined;

  if (!ROOMS_ON) return null;

  const open = async () => {
    if (busy) return;
    setErr("");
    if (existing) { router.push({ pathname: "/chat", params: { room: existing.room } }); return; }
    const me = getMeProfile();
    if (!me) { router.push("/me"); return; }
    if (!them) { setErr(`Save ${name} in Your people first.`); return; }
    setBusy(true);
    try {
      const r = await createRoom({ myName: me.draft.name, myBirthDate: me.draft.date, profileId: them.id, partner: them.draft.name });
      router.push({ pathname: "/chat", params: { room: r.room } });
    } catch (e) {
      oops();
      setErr(e instanceof RoomError ? e.message : "Couldn't start the chat.");
    } finally { setBusy(false); }
  };

  return (
    <PressableScale onPress={open} disabled={busy} style={[s.link, style]} accessibilityLabel={existing ? `Open your private chat with ${name}` : `Invite ${name} to a private chat`}>
      <Text style={s.text}>{busy ? "One moment…" : existing ? `✉︎ Your private chat with ${name}` : `✉︎ Invite ${name} to a private chat`}</Text>
      {err ? <Text style={s.err}>{err}</Text> : null}
    </PressableScale>
  );
}

const s = StyleSheet.create({
  link: { alignSelf: "center", paddingVertical: 6, paddingHorizontal: 12, alignItems: "center" },
  text: { color: C.gold, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  err: { color: C.warn, fontSize: 12, marginTop: 4 },
});
