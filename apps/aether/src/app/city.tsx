import { useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/components/text";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { type City, citiesLoaded, label, loadCities, POPULAR, searchCities } from "@/lib/cities";
import { deliverCity } from "@/lib/cityPick";
import { FadeIn, tick as tap } from "@/components/ui";
import { C } from "@/lib/theme";

const afterPaint = (fn: () => void, delay = 0) => { const t = setTimeout(fn, delay); return () => clearTimeout(t); };
const SkeletonBlock = ({ w, h }: { w: `${number}%`; h: number }) => <View style={{ width: w, height: h, backgroundColor: C.edge, opacity: 0.6 }} />;

export default function CityPicker() {
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const [ready, setReady] = useState(citiesLoaded);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Load the world list after the sheet has finished sliding in.
  useEffect(() => {
    if (ready) return;
    let alive = true;
    const cancel = afterPaint(() => {
      loadCities()
        .then(() => { if (alive) setReady(true); })
        .catch(() => { if (alive) setFailed(true); });
    }, 320);
    return () => { alive = false; cancel(); };
  }, [ready, attempt]);

  const retry = () => { setFailed(false); setAttempt((n) => n + 1); };

  const results = useMemo(() => (ready && q.trim() ? searchCities(q) : []), [q, ready]);
  const showPopular = !q.trim();
  const list = showPopular ? POPULAR : results;

  const choose = (c: City) => {
    tap();
    deliverCity(c);
    router.back();
  };

  return (
    <View style={[s.page, { paddingBottom: insets.bottom }]}>
      <View style={s.searchRow}>
        <TextInput
          style={s.input}
          value={q}
          onChangeText={setQ}
          autoFocus
          placeholder="Search any city or town"
          placeholderTextColor={C.mute}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search birth city"
        />
        {q.length > 0 && (
          <Pressable onPress={() => setQ("")} hitSlop={12} style={s.clear} accessibilityLabel="Clear search">
            <Text style={s.clearText}>×</Text>
          </Pressable>
        )}
      </View>

      {failed && !showPopular ? (
        <Pressable onPress={retry} style={s.row} accessibilityRole="button" accessibilityLabel="Try loading cities again">
          <Text style={s.empty}>Couldn’t load the city list. Check your connection and tap to try again.</Text>
        </Pressable>
      ) : !ready && !showPopular ? (
        <View style={s.skeleton}>
          {Array.from({ length: 7 }, (_, i) => (
            <View key={i} style={s.skelRow}>
              <SkeletonBlock w={`${50 + ((i * 17) % 35)}%`} h={16} />
              <SkeletonBlock w={`${30 + ((i * 11) % 25)}%`} h={12} />
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(c, i) => `${label(c)}-${i}`}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListHeaderComponent={showPopular ? <Text style={s.section}>Popular</Text> : undefined}
          ListEmptyComponent={
            <Text style={s.empty}>
              No town called “{q.trim()}”. Try a nearby bigger town, or add the country after a comma: “Aba, Nigeria”.
            </Text>
          }
          renderItem={({ item, index }) => (
            <FadeIn delay={Math.min(index, 8) * 25}>
              <Pressable
                onPress={() => choose(item)}
                style={({ pressed }) => [s.row, pressed && { backgroundColor: C.card }]}
                accessibilityRole="button"
                accessibilityLabel={label(item)}
              >
                <Text style={s.name}>{item.name}</Text>
                <Text style={s.sub} numberOfLines={1}>{[item.region !== item.name && item.region, item.country].filter(Boolean).join(", ")}</Text>
              </Pressable>
            </FadeIn>
          )}
          ListFooterComponent={<Text style={s.credit}>Places from GeoNames (CC BY 4.0)</Text>}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  searchRow: { margin: 16, marginBottom: 8, justifyContent: "center" },
  input: { backgroundColor: C.card, color: C.ink, borderColor: C.edge, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingRight: 44, paddingVertical: 12, fontSize: 17 },
  clear: { position: "absolute", right: 12, width: 28, height: 28, borderRadius: 14, backgroundColor: C.edge, alignItems: "center", justifyContent: "center" },
  clearText: { color: C.ink, fontSize: 18, lineHeight: 20 },
  section: { color: C.mute, fontSize: 13, fontWeight: "600", paddingHorizontal: 16, paddingVertical: 8 },
  row: { paddingHorizontal: 16, paddingVertical: 12, borderBottomColor: C.edge, borderBottomWidth: StyleSheet.hairlineWidth },
  name: { color: C.ink, fontSize: 16 },
  sub: { color: C.mute, fontSize: 13, marginTop: 2 },
  empty: { color: C.mute, fontSize: 14, padding: 16, lineHeight: 20 },
  skeleton: { paddingHorizontal: 16, gap: 18, paddingTop: 12 },
  skelRow: { gap: 6 },
  credit: { color: C.mute, fontSize: 11, textAlign: "center", padding: 16, opacity: 0.7 },
});
