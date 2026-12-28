// Your birth details. Everything stays on this device.
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/components/text";
import { router } from "expo-router";
import { Button, Card, H1, Page, u } from "@/components/ui";
import { label as cityLabel, type City } from "@/lib/cities";
import { prefetchCities } from "@/lib/citiesData";
import { awaitCity } from "@/lib/cityPick";
import { setMe, useStore, validDate, validTime } from "@/lib/store";
import { C, label } from "@/lib/theme";

export default function MeScreen() {
  const { me } = useStore();
  const [name, setName] = useState(me?.name ?? "");
  const [fullName, setFullName] = useState(me?.fullName ?? "");
  const [date, setDate] = useState(me?.date ?? "");
  const [time, setTime] = useState(me?.time ?? "");
  const [city, setCity] = useState<City | null>(me?.city ?? null);
  const [err, setErr] = useState("");

  useEffect(() => { prefetchCities(); }, []);

  const pickCity = () => { awaitCity(setCity); router.push("/city"); };
  const save = () => {
    if (!name.trim()) return setErr("Add a name to call you.");
    if (!validDate(date)) return setErr("Birth date should look like 1990-08-19.");
    if (!validTime(time)) return setErr("Birth time should look like 14:30, or leave it empty.");
    setErr("");
    setMe({ name: name.trim(), fullName: fullName.trim(), date, time, city });
    router.replace("/");
  };

  return (
    <Page title="Your details">
      <H1>Your birth details</H1>
      <Text style={u.small}>Kept only on this device. Nothing is sent anywhere.</Text>
      <Card>
        <Field label="What should we call you?" value={name} onChange={setName} placeholder="Ada" />
        <Field label="Full birth name (for numerology)" value={fullName} onChange={setFullName} placeholder="Optional: as on your birth certificate" />
        <Field label="Birth date" value={date} onChange={setDate} placeholder="1990-08-19" keyboard="numbers-and-punctuation" />
        <Field label="Birth time" value={time} onChange={setTime} placeholder="Optional: 14:30" keyboard="numbers-and-punctuation" />
        <View style={{ gap: 6 }}>
          <Text style={s.label}>Birth city</Text>
          <Pressable onPress={pickCity} style={s.input} accessibilityRole="button" accessibilityLabel="Choose birth city">
            <Text style={{ color: city ? C.ink : C.faint, fontSize: 16 }}>{city ? cityLabel(city) : "Optional: choose a city"}</Text>
          </Pressable>
          <Text style={u.small}>Time and city add your rising sign and houses. Without them the rest still works.</Text>
        </View>
        {err ? <Text style={s.err} accessibilityRole="alert">{err}</Text> : null}
        <Button onPress={save}>Save</Button>
      </Card>
    </Page>
  );
}

function Field({ label: l, value, onChange, placeholder, keyboard }: {
  label: string; value: string; onChange: (s: string) => void; placeholder: string; keyboard?: "numbers-and-punctuation";
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{l}</Text>
      <TextInput
        style={s.input} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={C.faint}
        keyboardType={keyboard ?? "default"} autoCorrect={false} accessibilityLabel={l}
      />
    </View>
  );
}

const s = StyleSheet.create({
  label: { ...label, fontSize: 10, color: C.mute },
  input: { borderColor: C.edge, borderWidth: 1, color: C.ink, fontSize: 16, paddingHorizontal: 12, paddingVertical: 12, backgroundColor: C.bg },
  err: { color: C.ink, borderLeftColor: C.ink, borderLeftWidth: 3, paddingLeft: 10, fontSize: 14 },
});
