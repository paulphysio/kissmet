// Privacy and terms in plain words. Keep this in step with what the code does.
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PressableScale, SoundToggle } from "@/components/motion";
import { Inlay } from "@/components/Ornament";
import { C, F, tint } from "@/lib/theme";

const SECTIONS: [string, string[]][] = [
  ["What stays on your phone", [
    "Everyone you add, with their birth details, quiz, palm, face and tarot readings.",
    "Your cycle tracker, notification settings and purchase passes.",
    "“Delete all my data” on Your people removes all of it.",
  ]],
  ["What goes to the Kissmet server, and why", [
    "Ask about them: both people’s birth details and your question, to write the answer. Not stored.",
    "Photo palm or face reading: the one photo, read once and never stored.",
    "Private chats: your codename, two yes/no answers (18 or over, intimacy opt-in) and your messages. Messages delete themselves after 24 hours; either person can delete the whole chat for both.",
    "Daily notifications on the web, only if you turn them on: the next two weeks of short messages (already written on your phone), your time zone, the hour you chose and your browser’s push address. No names or birth details. Turning them off deletes this; so does not opening Kissmet for 30 days. In the Android app, notifications are scheduled on the phone and nothing is sent.",
    "Meet, only if you join: your codename, gender, who you’d like to meet, short bio, city and birth details, to score matches. Others see your codename, age, city, sun sign, bio and score, never your birth details. “Leave Meet” deletes your profile. Reports you make are kept so we can review them.",
  ]],
  ["Payments", [
    "Handled by Stripe. Kissmet never sees your card. We only learn whether a payment went through.",
  ]],
  ["What we never do", [
    "Sell your data, show ads, or share anyone’s cycle, health or birth details with a match.",
    "Comment on anyone’s looks, age, gender or ethnicity in readings.",
  ]],
  ["The rules", [
    "Meet and private chats are for people 18 or over.",
    "Be respectful. Harassment, scams, fake profiles and anything involving minors get you removed.",
    "Readings are for entertainment and reflection, not advice. Real people are more than their charts.",
  ]],
];

export default function Privacy() {
  const insets = useSafeAreaInsets();
  return (
    <View style={s.root}>
      <Inlay />
      <ScrollView contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }]}>
        <View style={s.topBar}>
          <PressableScale onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={s.back} accessibilityLabel="Back">
            <Text style={s.backText}>‹</Text>
          </PressableScale>
          <Text style={s.topTitle}>Privacy & rules</Text>
          <SoundToggle style={s.back} />
        </View>
        {SECTIONS.map(([title, lines]) => (
          <View key={title} style={s.card}>
            <Text style={s.title}>{title}</Text>
            {lines.map((l) => <Text key={l} style={s.body}>· {l}</Text>)}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 16, gap: 12 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  card: { backgroundColor: tint(C.card, 0.92), borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, padding: 14, gap: 6 },
  title: { color: C.gold, fontSize: 16, fontFamily: F.display },
  body: { color: C.ink, fontSize: 14, lineHeight: 21 },
});
