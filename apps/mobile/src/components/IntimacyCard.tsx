// The sex & intimacy section of the report. Locked unless both people joined
// a private chat, are 18 or over and both said yes there. Checks the server
// each time it opens, so saying no on either phone locks it straight away.
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import type { Compatibility, Person } from "@kissmet/engine";
import { ChatLink } from "@/components/ChatLink";
import { PressableScale } from "@/components/motion";
import { findProfile } from "@/lib/beyond";
import { intimacy } from "@/lib/intimacy";
import { bodyMatch, libidoMatch } from "@/lib/libido";
import { useProfiles } from "@/lib/profiles";
import { roomForProfile, roomState, ROOMS_ON, useRooms } from "@/lib/rooms";
import { C, F, tint } from "@/lib/theme";

export function IntimacyCard({ c, b }: { c: Compatibility; b: Person }) {
  const { profiles } = useProfiles();
  useRooms();
  const them = findProfile(profiles.filter((p) => !p.isMe), b.name, b.birth.date);
  const room = them ? roomForProfile(them.id) : undefined;
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!room) return;
    let live = true;
    roomState(room).catch(() => {}).finally(() => { if (live) setChecked(true); });
    return () => { live = false; };
  }, [room?.room]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = Boolean(room?.intimacy && checked);
  if (!open) {
    return (
      <View style={[s.card, s.locked]}>
        <Text style={s.lockTitle}>Sex & intimacy</Text>
        <Text style={s.body}>Pace, who reaches first and what helps you both feel safe. Written around consent and talking openly.</Text>
        <Text style={s.small}>
          {room
            ? `Unlocks when you and ${b.name} both say yes in your private chat. You both need to be 18 or over.`
            : ROOMS_ON
              ? `Unlocks only when you and ${b.name} both join Kissmet, are 18 or over and both say yes. Start with a private chat.`
              : "Unlocks only when you both join Kissmet, are 18 or over and both say yes. Private chats switch on soon."}
        </Text>
        {room ? (
          <PressableScale onPress={() => router.push({ pathname: "/chat", params: { room: room.room } })} style={s.link} accessibilityLabel="Open your private chat">
            <Text style={s.linkText}>Open your private chat ›</Text>
          </PressableScale>
        ) : <ChatLink name={b.name} date={b.birth.date} />}
      </View>
    );
  }

  const r = intimacy(c);
  return (
    <View style={s.card}>
      <Text style={s.title}>Sex & intimacy</Text>
      <Text style={s.lede}>{r.lede}</Text>
      {r.sections.map((x) => (
        <View key={x.title} style={s.part}>
          <Text style={s.label}>{x.title}</Text>
          <Text style={s.body}>{x.text}</Text>
        </View>
      ))}
      <Text style={s.title}>Libido match</Text>
      {libidoMatch(c.A, c.B).map((x) => (
        <View key={x.title} style={s.part}>
          <Text style={s.label}>{x.title}</Text>
          <Text style={s.body}>{x.text}</Text>
        </View>
      ))}
      <Text style={s.title}>Where you each love to be touched</Text>
      {bodyMatch(c.A, c.B).map((x) => (
        <View key={x.title} style={s.part}>
          <Text style={s.label}>{x.title}</Text>
          <Text style={s.body}>{x.text}</Text>
        </View>
      ))}
      <View style={s.consent}>
        <Text style={s.label}>Always</Text>
        <Text style={s.body}>{r.consent}</Text>
      </View>
      <Text style={s.small}>Either of you can lock this again from your private chat at any time.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  locked: { borderStyle: "dashed", borderColor: C.gold },
  lockTitle: { color: C.gold, fontSize: 16, fontFamily: F.display },
  title: { color: C.rose, fontSize: 16, fontFamily: F.display, letterSpacing: 1 },
  lede: { color: C.ink, fontSize: 18, lineHeight: 24, fontFamily: F.serif },
  part: { gap: 4, borderLeftColor: C.cardEdge, borderLeftWidth: 2, paddingLeft: 12 },
  label: { color: C.gold, fontSize: 12, fontFamily: F.display, letterSpacing: 1.5 },
  body: { color: C.ink, fontSize: 15, lineHeight: 22 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19 },
  consent: { gap: 6, backgroundColor: tint(C.emerald, 0.28), borderRadius: 12, padding: 12 },
  link: { alignSelf: "flex-start", paddingVertical: 4 },
  linkText: { color: C.gold, fontSize: 14, fontFamily: F.display, letterSpacing: 0.5 },
});
