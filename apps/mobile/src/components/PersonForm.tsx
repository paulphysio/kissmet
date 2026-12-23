import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { useEffect } from "react";
import { type City, label } from "@/lib/cities";
import { prefetchCities } from "@/lib/citiesData";
import { awaitCity } from "@/lib/cityPick";
import { pop, PressableScale } from "@/components/motion";
import { C, F, tint } from "@/lib/theme";

export type Blood = "A" | "B" | "AB" | "O";
export interface PersonDraft {
  name: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM or ""
  city: City | null;
  blood: Blood | null;
}
export const emptyPerson = (): PersonDraft => ({ name: "", date: "", time: "", city: null, blood: null });

/** Turns typed digits into YYYY-MM-DD as the user types. */
export const maskDate = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 8);
  return [d.slice(0, 4), d.slice(4, 6), d.slice(6, 8)].filter(Boolean).join("-");
};
const maskTime = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d;
};

export function dateError(date: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return "Use YYYY-MM-DD";
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return "That date doesn't exist";
  if (y < 1900 || dt.getTime() > Date.now()) return "Pick a date between 1900 and today";
  return null;
}
export function timeError(time: string): string | null {
  if (!time) return null;
  const m = /^(\d{2}):(\d{2})$/.exec(time);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return "Use 24-hour HH:MM, or leave empty";
  return null;
}
export const personValid = (p: PersonDraft) => Boolean(p.name.trim() && !dateError(p.date) && !timeError(p.time) && p.city);

export function PersonForm({ value, onChange, showErrors, namePlaceholder }: {
  value: PersonDraft;
  onChange: (p: PersonDraft) => void;
  showErrors: boolean;
  namePlaceholder: string;
}) {
  const set = (patch: Partial<PersonDraft>) => onChange({ ...value, ...patch });
  // On the web, start downloading the city list while they type their name.
  useEffect(() => { prefetchCities(); }, []);
  const dErr = showErrors ? dateError(value.date) : null;
  const tErr = showErrors ? timeError(value.time) : null;

  const pickCity = () => {
    awaitCity((city) => onChange({ ...value, city }));
    router.push("/city");
  };

  return (
    <View style={s.card}>
      <Text style={s.field}>Codename</Text>
      <TextInput
        style={[s.input, showErrors && !value.name.trim() && s.bad]}
        value={value.name}
        onChangeText={(name) => set({ name: name.slice(0, 20) })}
        placeholder={namePlaceholder}
        placeholderTextColor={C.mute}
        autoCapitalize="words"
        accessibilityLabel="Codename"
      />

      <View style={s.row}>
        <View style={s.col}>
          <Text style={s.field}>Birth date</Text>
          <TextInput
            style={[s.input, dErr && s.bad]}
            value={value.date}
            onChangeText={(t) => set({ date: maskDate(t) })}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={C.mute}
            keyboardType="number-pad"
            maxLength={10}
            accessibilityLabel="Birth date"
          />
          {dErr && <Text style={s.err}>{dErr}</Text>}
        </View>
        <View style={s.col}>
          <Text style={s.field}>Birth time</Text>
          <TextInput
            style={[s.input, tErr && s.bad]}
            value={value.time}
            onChangeText={(t) => set({ time: maskTime(t) })}
            placeholder="HH:MM"
            placeholderTextColor={C.mute}
            keyboardType="number-pad"
            maxLength={5}
            accessibilityLabel="Birth time, optional"
          />
          {tErr && <Text style={s.err}>{tErr}</Text>}
        </View>
      </View>
      <Text style={s.hint}>No birth time? Leave it empty. You’ll just miss the rising sign.</Text>

      <Text style={s.field}>Birth city</Text>
      <PressableScale onPress={pickCity} style={[s.input, s.cityBtn, showErrors && !value.city && s.bad]} accessibilityLabel="Choose birth city">
        <Text style={value.city ? s.cityText : s.cityPlaceholder} numberOfLines={1}>
          {value.city ? label(value.city) : "Search any city or town"}
        </Text>
        <Text style={s.chev}>›</Text>
      </PressableScale>

      <Text style={s.field}>Blood group <Text style={s.opt}>(optional)</Text></Text>
      <View style={s.chips}>
        {(["A", "B", "AB", "O"] as Blood[]).map((b) => {
          const on = value.blood === b;
          return (
            <Pressable
              key={b}
              onPress={() => { pop(); set({ blood: on ? null : b }); }}
              style={[s.chip, on && s.chipOn]}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
            >
              <Text style={[s.chipText, on && s.chipTextOn]}>{b}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 18, padding: 16, gap: 6 },
  field: { color: C.mute, fontSize: 13, marginTop: 8 },
  opt: { color: C.mute, fontSize: 12, opacity: 0.8 },
  input: { backgroundColor: C.bg, color: C.ink, borderColor: C.cardEdge, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 16, minHeight: 48 },
  bad: { borderColor: C.warn },
  err: { color: C.warn, fontSize: 12, marginTop: 4 },
  hint: { color: C.mute, fontSize: 12, marginTop: 4 },
  row: { flexDirection: "row", gap: 10 },
  col: { flex: 1 },
  cityBtn: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cityText: { color: C.ink, fontSize: 16, flex: 1 },
  cityPlaceholder: { color: C.mute, fontSize: 16, flex: 1 },
  chev: { color: C.rose, fontSize: 24, marginLeft: 8, lineHeight: 26 },
  chips: { flexDirection: "row", gap: 8, marginTop: 2 },
  chip: { borderColor: C.cardEdge, borderWidth: 1, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 10, minWidth: 56, alignItems: "center" },
  chipOn: { backgroundColor: C.rose, borderColor: C.rose },
  chipText: { color: C.ink, fontSize: 15 },
  chipTextOn: { color: C.onAccent, fontFamily: F.display },
});
