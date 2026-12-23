// Today: the Moon right now, your numerology day, a daily fortune cookie
// (lucky colour and time, unlucky colour and time, a dating tip) and your
// cycle (private, if you track it).
import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card, MoonDisc, u } from "@/components/Ui";
import { DailyNotesCard } from "@/components/DailyNotesCard";
import { Breathe, Burst, FadeIn, PressableScale, Shine, SoundToggle, sparkle, Starfield, Wiggle } from "@/components/motion";
import { sfx } from "@/lib/sound";
import { Inlay } from "@/components/Ornament";
import { cycleInfo, PHASE, useCycle } from "@/lib/cycle";
import { toPerson } from "@/lib/pair";
import { useProfiles } from "@/lib/profiles";
import { fortuneCookie, moonNow, personalDay, type Fortune } from "@/lib/today";
import { C, F, tint } from "@/lib/theme";

const localDate = (tz?: string) => new Intl.DateTimeFormat("en-CA", tz ? { timeZone: tz } : {}).format(new Date());
const greeting = () => { const h = new Date().getHours(); return h < 5 ? "Late night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
const deviceTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export default function Today() {
  const insets = useSafeAreaInsets();
  const { ready, profiles } = useProfiles();
  const { starts } = useCycle();
  const meP = profiles.find((p) => p.isMe);
  const tz = meP?.draft.city?.tz ?? deviceTz();
  const today = localDate(tz);

  const moon = useMemo(() => moonNow(), []);
  const meKey = meP ? `${meP.id}:${meP.updated}` : "";
  const cookie = useMemo<Fortune | null>(() => {
    if (!meP) return null;
    try { return fortuneCookie(toPerson(meP.draft), meP.draft.date, today, tz); } catch { return null; }
  }, [meKey, today, tz]); // eslint-disable-line react-hooks/exhaustive-deps
  const pd = meP ? personalDay(meP.draft.date, today) : null;
  const cyc = meP ? cycleInfo(starts, today) : null;
  const [open, setOpen] = useState(false);
  const [burst, setBurst] = useState(0);
  // Snap, then glitter as the slip comes out.
  const crack = () => { sfx("crack"); setBurst((b) => b + 1); setOpen(true); setTimeout(sparkle, 260); };

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={30} />
      <ScrollView contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 48 }]}>
        <View style={s.topBar}>
          <PressableScale onPress={() => router.back()} style={s.back} accessibilityLabel="Back">
            <Text style={s.backText}>‹</Text>
          </PressableScale>
          <Text style={s.topTitle}>Today</Text>
          <SoundToggle style={s.back} />
        </View>

        <View style={{ gap: 14 }}>
          <FadeIn>
            <Text style={s.date}>{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</Text>
            <Text style={s.h1}>{greeting()}{meP ? `, ${meP.draft.name}` : ""}</Text>
          </FadeIn>

          <Card delay={80}>
            <View style={s.moonRow}>
              <Breathe period={8000} grow={0.05} tilt={0}><MoonDisc angle={moon.angle} size={68} /></Breathe>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.moonName}>{moon.phase}</Text>
                <Text style={u.small}>{moon.lit}% lit, {moon.waxing ? "growing" : "shrinking"}</Text>
              </View>
            </View>
            <Text style={u.body}>{moon.tip}</Text>
          </Card>

          {cookie ? (
            <Card title="Fortune cookie" delay={160}>
              {!open ? (
                <PressableScale onPress={crack} style={s.cookieShut} accessibilityLabel="Crack open today's fortune cookie">
                  <Wiggle><Text style={s.cookieEmoji}>🥠</Text></Wiggle>
                  <Text style={s.cookieHint}>Tap to crack it open</Text>
                </PressableScale>
              ) : (
                <FadeIn from={-10}>
                  <View style={{ gap: 14 }}>
                    <View style={s.slip}>
                      <Burst play={burst} />
                      <Text style={s.slipText}>“{cookie.fortune}”</Text>
                      {pd ? <Text style={s.slipNote}>Personal day {pd.day} · personal year {pd.year}</Text> : null}
                    </View>
                    <View style={s.grid}>
                      <Luck delay={250} label="Lucky colour" value={cookie.luckyColour.name} swatch={cookie.luckyColour.hex} good />
                      <Luck delay={330} label="Lucky time" value={cookie.luckyTime} note={`${cookie.luckyPlanet} hour`} good />
                      <Luck delay={410} label="Unlucky colour" value={cookie.unluckyColour.name} swatch={cookie.unluckyColour.hex} />
                      <Luck delay={490} label="Unlucky time" value={cookie.unluckyTime} note={`${cookie.unluckyPlanet} hour`} />
                    </View>
                    <FadeIn delay={600}><View style={s.tip}>
                      <Text style={u.label}>Dating tip for today</Text>
                      <Text style={s.tipText}>{cookie.tip}</Text>
                    </View></FadeIn>
                  </View>
                </FadeIn>
              )}
            </Card>
          ) : ready && !meP ? (
            <Card title="Add yourself first" delay={160}>
              <Text style={u.body}>Your fortune cookie is worked out from your birthday and today’s sky.</Text>
              <PressableScale onPress={() => router.push("/me")} style={s.cta} accessibilityLabel="Add yourself">
                <Shine /><Text style={s.ctaText}>Add yourself</Text>
              </PressableScale>
            </Card>
          ) : null}

          {cyc ? (
            <Card title={`Cycle day ${cyc.day}`} right={PHASE[cyc.phase].title} delay={220}>
              <Text style={u.body}>{PHASE[cyc.phase].note}</Text>
              <Text style={u.small}>Private: only on this phone, never shown to anyone.</Text>
            </Card>
          ) : null}

          {meP ? (
            <FadeIn delay={280}>
              <DailyNotesCard people={profiles.filter((p) => !p.isMe)} hasMe />
            </FadeIn>
          ) : null}

          <Text style={s.caveat}>For entertainment and reflection.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

function Luck({ label, value, swatch, note, good, delay = 0 }: { label: string; value: string; swatch?: string; note?: string; good?: boolean; delay?: number }) {
  return (
    <FadeIn delay={delay} from={10} style={s.luckBox}>
    <View style={[s.luck, { borderColor: good ? tint(C.gold, 0.5) : tint(C.warn, 0.45) }]}>
      <Text style={[s.luckLabel, { color: good ? C.gold : C.warn }]}>{label}</Text>
      <View style={s.luckRow}>
        {swatch ? <View style={[s.swatch, { backgroundColor: swatch }]} /> : null}
        <Text style={s.luckValue}>{value}</Text>
      </View>
      {note ? <Text style={u.small}>{note}</Text> : null}
    </View>
    </FadeIn>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 16 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  date: { color: C.mute, fontSize: 12, fontFamily: F.display, letterSpacing: 2, textTransform: "uppercase" },
  h1: { color: C.ink, fontSize: 28, fontFamily: F.displayBold, marginTop: 4 },
  moonRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  moonName: { color: C.gold, fontSize: 22, fontFamily: F.displayBold },
  cookieShut: { alignItems: "center", gap: 6, paddingVertical: 18 },
  cookieEmoji: { fontSize: 64 },
  cookieHint: { color: C.gold, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  slip: { backgroundColor: "#f4ecd8", borderRadius: 6, paddingVertical: 14, paddingHorizontal: 16, gap: 6, transform: [{ rotate: "-1deg" }] },
  slipText: { color: "#3a2e1c", fontSize: 19, lineHeight: 26, fontFamily: F.serif, textAlign: "center" },
  slipNote: { color: "#7a6a4f", fontSize: 12, textAlign: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  luckBox: { flexBasis: "47%", flexGrow: 1, minWidth: 0 },
  luck: { flexGrow: 1, borderWidth: 1, borderRadius: 12, padding: 12, gap: 6 },
  luckLabel: { fontSize: 11, fontFamily: F.display, letterSpacing: 1, textTransform: "uppercase" },
  luckRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  swatch: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: tint(C.ink, 0.3) },
  luckValue: { color: C.ink, fontSize: 16, fontFamily: F.serif, flexShrink: 1 },
  tip: { gap: 4, borderLeftColor: C.rose, borderLeftWidth: 2, paddingLeft: 12 },
  tipText: { color: C.ink, fontSize: 18, lineHeight: 24, fontFamily: F.serif },
  cta: { backgroundColor: C.rose, borderRadius: 16, overflow: "hidden", paddingVertical: 15, alignItems: "center" },
  ctaText: { color: C.onAccent, fontSize: 15, fontFamily: F.displayBold, letterSpacing: 1 },
  caveat: { color: C.mute, fontSize: 12, textAlign: "center", marginTop: 4 },
});
