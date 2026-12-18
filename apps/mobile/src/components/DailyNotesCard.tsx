// Pick one saved person to get a daily note about, and when it arrives.
// On web this explains that daily notes come with the phone app.
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { PressableScale, success } from "@/components/motion";
import { disableDaily, enableDaily, NOTIFY_SUPPORTED, NOTIFY_UNSUPPORTED_TEXT } from "@/lib/notify";
import { useNotifySettings } from "@/lib/notifySettings";
import type { SavedProfile } from "@/lib/profiles";
import { C, F, tint } from "@/lib/theme";

const HOURS: { hour: number; label: string }[] = [
  { hour: 8, label: "8 am" },
  { hour: 12, label: "Noon" },
  { hour: 19, label: "7 pm" },
];

export function DailyNotesCard({ people }: { people: SavedProfile[] }) {
  const { settings } = useNotifySettings();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  if (!NOTIFY_SUPPORTED) {
    return (
      <View style={s.card}>
        <Text style={s.title}>Daily notes</Text>
        <Text style={s.small}>{NOTIFY_UNSUPPORTED_TEXT}</Text>
      </View>
    );
  }

  const pick = async (personId: string | null, hour = settings?.hour ?? 8) => {
    if (busy) return;
    setBusy(true);
    setNote("");
    if (!personId) {
      await disableDaily();
    } else {
      const r = await enableDaily(personId, hour);
      if (r === "on") success();
      setNote(r === "denied" ? "Notifications are off for Kissmet. Turn them on in your phone's Settings, then try again."
        : r === "failed" ? "Couldn't set up the notes. Try again in a moment." : "");
    }
    setBusy(false);
  };

  const followed = people.find((p) => p.id === settings?.personId);
  return (
    <View style={s.card}>
      <Text style={s.title}>Daily notes</Text>
      <Text style={s.small}>
        {followed ? `Every day you'll get a short note on how ${followed.draft.name} is likely to be, and the best time to message.`
          : "Get a short note each day on how someone is likely to be, and the best time to message. Worked out on this phone."}
      </Text>
      <View style={s.chips}>
        {people.map((p) => {
          const on = p.id === settings?.personId;
          return (
            <PressableScale key={p.id} onPress={() => pick(p.id)} selected={on} disabled={busy}
              style={[s.chip, on && s.chipOn]} accessibilityLabel={`Daily notes about ${p.draft.name}`}>
              <Text style={[s.chipText, on && s.chipTextOn]}>{p.draft.name}</Text>
            </PressableScale>
          );
        })}
        <PressableScale onPress={() => pick(null)} selected={!settings} disabled={busy}
          style={[s.chip, !settings && s.chipOn]} accessibilityLabel="Daily notes off">
          <Text style={[s.chipText, !settings && s.chipTextOn]}>Off</Text>
        </PressableScale>
      </View>
      {settings && (
        <View style={s.chips}>
          {HOURS.map((h) => {
            const on = h.hour === settings.hour;
            return (
              <PressableScale key={h.hour} onPress={() => pick(settings.personId, h.hour)} selected={on} disabled={busy}
                style={[s.chip, on && s.chipOn]} accessibilityLabel={`Notes at ${h.label}`}>
                <Text style={[s.chipText, on && s.chipTextOn]}>{h.label}</Text>
              </PressableScale>
            );
          })}
        </View>
      )}
      {note ? <Text style={s.warn}>{note}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, padding: 14, gap: 10, marginTop: 8 },
  title: { color: C.gold, fontSize: 16, fontFamily: F.display, letterSpacing: 1 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19 },
  warn: { color: C.warn, fontSize: 13, lineHeight: 19 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderColor: C.cardEdge, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { borderColor: C.rose, backgroundColor: tint(C.rose, 0.16) },
  chipText: { color: C.mute, fontSize: 13, fontFamily: F.display },
  chipTextOn: { color: C.gold },
});
