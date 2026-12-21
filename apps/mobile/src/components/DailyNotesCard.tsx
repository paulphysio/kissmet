// The daily notification switch: off or a time, and optionally one person to
// add a line about. Shown on Today and on the people page. On an iPhone in a
// Safari tab it explains how to add Kissmet to the Home Screen first.
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { PressableScale, success } from "@/components/motion";
import { disableDaily, enableDaily, notifySupport } from "@/lib/notify";
import { useNotifySettings } from "@/lib/notifySettings";
import type { SavedProfile } from "@/lib/profiles";
import { C, F, tint } from "@/lib/theme";

const HOURS: { hour: number; label: string }[] = [
  { hour: 8, label: "8 am" },
  { hour: 12, label: "Noon" },
  { hour: 19, label: "7 pm" },
];

const NOTE = {
  denied: "Notifications are blocked for Kissmet. Allow them in your phone's Settings, then try again.",
  failed: "Couldn't turn on notifications. Check your connection and try again.",
  "no-me": "Add yourself first: the daily fortune is worked out from your birthday.",
} as const;

export function DailyNotesCard({ people, hasMe }: { people: SavedProfile[]; hasMe: boolean }) {
  const { settings } = useNotifySettings();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const support = notifySupport();

  const title = <Text style={s.title}>Daily notification</Text>;
  if (support !== "ok") {
    return (
      <View style={s.card}>
        {title}
        {support === "install" ? (
          <>
            <Text style={s.body}>On iPhone, notifications work from the Home Screen app:</Text>
            <Text style={s.step}>1. Tap the Share button at the bottom of Safari.</Text>
            <Text style={s.step}>2. Choose “Add to Home Screen”, then “Add”.</Text>
            <Text style={s.step}>3. Open Kissmet from your Home Screen and turn this on there.</Text>
          </>
        ) : (
          <Text style={s.small}>{support === "off" ? "Notifications aren't switched on yet." : "This browser can't show notifications. Try Chrome, or the Kissmet app."}</Text>
        )}
      </View>
    );
  }

  if (!hasMe) {
    return (
      <View style={s.card}>
        {title}
        <Text style={s.small}>Your daily fortune is worked out from your birthday.</Text>
        <PressableScale onPress={() => router.push("/me")} style={s.link} accessibilityLabel="Add yourself">
          <Text style={s.linkText}>Add yourself ›</Text>
        </PressableScale>
      </View>
    );
  }

  const apply = async (hour: number | null, personId: string | null) => {
    if (busy) return;
    setBusy(true);
    setNote("");
    if (hour === null) await disableDaily();
    else {
      const r = await enableDaily(hour, personId);
      if (r === "on") success();
      else setNote(NOTE[r]);
    }
    setBusy(false);
  };

  const followed = people.find((p) => p.id === settings?.personId);
  return (
    <View style={s.card}>
      {title}
      <Text style={s.small}>
        {settings
          ? `Every day at ${HOURS.find((h) => h.hour === settings.hour)?.label ?? `${settings.hour}:00`}: your lucky colour and time and a dating tip${followed ? `, plus how ${followed.draft.name} is likely to be` : ""}.`
          : "Your fortune cookie every day: lucky colour, lucky time and a dating tip."}
      </Text>
      <View style={s.chips}>
        <Chip label="Off" on={!settings} disabled={busy} onPress={() => apply(null, null)} a11y="Daily notification off" />
        {HOURS.map((h) => (
          <Chip key={h.hour} label={h.label} on={settings?.hour === h.hour} disabled={busy}
            onPress={() => apply(h.hour, settings?.personId ?? null)} a11y={`Daily notification at ${h.label}`} />
        ))}
      </View>
      {settings && people.length > 0 ? (
        <>
          <Text style={s.small}>Also tell me how this person is likely to be:</Text>
          <View style={s.chips}>
            <Chip label="No one" on={!followed} disabled={busy} onPress={() => apply(settings.hour, null)} a11y="Follow no one" />
            {people.map((p) => (
              <Chip key={p.id} label={p.draft.name} on={p.id === followed?.id} disabled={busy}
                onPress={() => apply(settings.hour, p.id)} a11y={`Also about ${p.draft.name}`} />
            ))}
          </View>
        </>
      ) : null}
      {note ? <Text style={s.warn}>{note}</Text> : null}
    </View>
  );
}

function Chip({ label, on, disabled, onPress, a11y }: { label: string; on: boolean; disabled: boolean; onPress: () => void; a11y: string }) {
  return (
    <PressableScale onPress={onPress} selected={on} disabled={disabled} style={[s.chip, on && s.chipOn]} accessibilityLabel={a11y}>
      <Text style={[s.chipText, on && s.chipTextOn]}>{label}</Text>
    </PressableScale>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  title: { color: C.gold, fontSize: 16, fontFamily: F.display, letterSpacing: 1 },
  body: { color: C.ink, fontSize: 15, lineHeight: 21 },
  step: { color: C.ink, fontSize: 14, lineHeight: 20, paddingLeft: 4 },
  small: { color: C.mute, fontSize: 13, lineHeight: 19 },
  warn: { color: C.warn, fontSize: 13, lineHeight: 19 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderColor: C.cardEdge, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, minHeight: 40, justifyContent: "center" },
  chipOn: { borderColor: C.rose, backgroundColor: tint(C.rose, 0.16) },
  chipText: { color: C.mute, fontSize: 13, fontFamily: F.display },
  chipTextOn: { color: C.gold },
  link: { alignSelf: "flex-start", paddingVertical: 6 },
  linkText: { color: C.gold, fontSize: 14, fontFamily: F.display },
});
