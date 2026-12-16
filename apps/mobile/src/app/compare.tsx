// Compare you with two or three saved people, side by side.
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { afterPaint, CountUp, FadeIn, GrowBar, PressableScale, Shine, SkeletonCard, SoundToggle, Starfield, success, tap } from "@/components/motion";
import { Divider, Inlay } from "@/components/Ornament";
import { comparePeople, type Comparison } from "@/lib/compare";
import { setPair, toPerson } from "@/lib/pair";
import { getMeProfile, getProfile, useProfiles, type SavedProfile } from "@/lib/profiles";
import { C, F } from "@/lib/theme";

const MAX = 3;

export default function Compare() {
  const insets = useSafeAreaInsets();
  const { ready, profiles } = useProfiles();
  const me = getMeProfile();
  const others = profiles.filter((p) => !p.isMe);
  const [picked, setPicked] = useState<string[]>([]);
  const [shown, setShown] = useState<string[] | null>(null);
  // Drop anyone deleted since they were picked.
  const chosen = picked.filter((id) => others.some((o) => o.id === id));

  const toggle = (id: string) => {
    tap();
    setPicked(chosen.includes(id) ? chosen.filter((x) => x !== id) : chosen.length >= MAX ? chosen : [...chosen, id]);
  };

  const back = () => (shown ? setShown(null) : router.back());

  return (
    <View style={s.root}>
      <Inlay />
      <Starfield count={30} />
      <ScrollView contentContainerStyle={[s.page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }]}>
        <View style={s.topBar}>
          <PressableScale onPress={back} style={s.icon} accessibilityLabel="Back"><Text style={s.backText}>‹</Text></PressableScale>
          <Text style={s.topTitle}>Compare</Text>
          <SoundToggle style={s.icon} />
        </View>

        {!ready ? (
          <View style={{ gap: 12 }}><SkeletonCard lines={2} /><SkeletonCard lines={2} /></View>
        ) : !me ? (
          <Empty title="Add yourself first" body="Every comparison is you with them." cta="Add yourself" onPress={() => router.push("/me")} />
        ) : others.length < 2 ? (
          <Empty title="Add at least two people" body={`You have ${others.length === 1 ? "one person" : "no one"} saved so far.`}
            cta="Add someone" onPress={() => router.push({ pathname: "/me", params: { add: "1" } })} />
        ) : shown ? (
          <Results key={shown.join()} me={me} ids={shown} onChange={() => setShown(null)} />
        ) : (
          <FadeIn style={{ gap: 12 }}>
            <Text style={s.h1}>Who are you choosing between?</Text>
            <Text style={s.lede}>Pick two or three people. You’ll see them side by side.</Text>
            {others.map((p, i) => {
              const n = chosen.indexOf(p.id);
              const on = n >= 0;
              const full = !on && chosen.length >= MAX;
              return (
                <FadeIn key={p.id} delay={80 + i * 50}>
                  <PressableScale onPress={() => toggle(p.id)} disabled={full} haptic={false}
                    style={[s.pick, on && s.pickOn]} accessibilityLabel={`${on ? "Remove" : "Add"} ${p.draft.name}`}>
                    <View style={[s.badge, on && s.badgeOn]}><Text style={[s.badgeText, on && s.badgeTextOn]}>{on ? n + 1 : ""}</Text></View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.pickName} numberOfLines={1}>{p.draft.name}</Text>
                      <Text style={s.small} numberOfLines={1}>{[p.draft.date, p.draft.city?.name].filter(Boolean).join(" · ")}</Text>
                    </View>
                  </PressableScale>
                </FadeIn>
              );
            })}
            <PressableScale onPress={() => setShown(chosen)} disabled={chosen.length < 2} style={[s.cta, { marginTop: 6 }]}
              accessibilityLabel="Compare them">
              <Shine /><Text style={s.ctaText}>{chosen.length < 2 ? `Pick ${2 - chosen.length} more` : `Compare ${chosen.length}`}</Text>
            </PressableScale>
          </FadeIn>
        )}
      </ScrollView>
    </View>
  );
}

function Empty({ title, body, cta, onPress }: { title: string; body: string; cta: string; onPress: () => void }) {
  return (
    <FadeIn style={{ gap: 12, paddingTop: 30 }}>
      <Text style={[s.h1, { textAlign: "center" }]}>{title}</Text>
      <Text style={[s.lede, { textAlign: "center" }]}>{body}</Text>
      <PressableScale onPress={onPress} style={s.cta} accessibilityLabel={cta}><Shine /><Text style={s.ctaText}>{cta}</Text></PressableScale>
    </FadeIn>
  );
}

function Results({ me, ids, onChange }: { me: SavedProfile; ids: string[]; onChange: () => void }) {
  const [cmp, setCmp] = useState<Comparison | null>(null);
  const [people, setPeople] = useState<SavedProfile[]>([]);
  const [error, setError] = useState("");
  const meId = me.id;

  // Runs once per chosen set (ids is stable state), not on every profile change.
  useEffect(() => {
    let chime: ReturnType<typeof setTimeout> | undefined;
    const cancel = afterPaint(() => {
      const self = getProfile(meId);
      const chosen = ids.map(getProfile).filter((p): p is SavedProfile => Boolean(p));
      try {
        if (!self || chosen.length < 2) throw new Error("missing");
        setCmp(comparePeople(toPerson(self.draft), chosen.map((p) => toPerson(p.draft))));
        setPeople(chosen);
        chime = setTimeout(success, 900);
      } catch {
        setError("Couldn't compare these people. Check their birth details.");
      }
    }, 600);
    return () => { cancel(); if (chime) clearTimeout(chime); };
  }, [meId, ids]);

  if (error) return <Text style={s.err}>{error}</Text>;
  if (!cmp) {
    return (
      <View style={{ gap: 12 }}>
        <Text style={s.incant}>Reading {ids.length} charts against yours…</Text>
        <SkeletonCard lines={2} /><SkeletonCard lines={3} /><SkeletonCard lines={3} />
      </View>
    );
  }

  const open = (i: number) => {
    setPair(toPerson(me.draft), toPerson(people[i].draft));
    router.push("/result");
  };
  const [overall, ...rows] = cmp.rows;

  return (
    <View style={{ gap: 14 }}>
      <FadeIn><Text style={s.kicker}>{me.draft.name} with…</Text></FadeIn>

      <View style={s.cols}>
        {cmp.people.map((p, i) => {
          const win = overall.best.includes(i);
          return (
            <FadeIn key={p.name + i} delay={120 + i * 140} from={30} style={s.colWrap}>
              <PressableScale onPress={() => open(i)} style={[s.col, win && s.colWin]} accessibilityLabel={`${p.name}, overall ${p.c.overall}. Open the full reading`}>
                <Text style={[s.crown, !win && { opacity: 0 }]}>♛</Text>
                <Text style={s.colName} numberOfLines={1}>{p.name}</Text>
                <CountUp to={p.c.overall} delay={300 + i * 140} style={[s.colScore, win && { color: C.gold }]} />
                <Text style={s.tiny}>overall</Text>
                <Text style={s.colLink}>Full reading ›</Text>
              </PressableScale>
            </FadeIn>
          );
        })}
      </View>

      {rows.map((r, j) => (
        <FadeIn key={r.key} delay={600 + j * 90}>
          <View style={s.card}>
            <View style={s.rowHead}>
              <Text style={s.secTitle}>{r.label}</Text>
              <Text style={s.tiny}>{r.hint}</Text>
            </View>
            <View style={s.cells}>
              {r.values.map((v, i) => {
                const win = r.best.includes(i);
                return (
                  <View key={i} style={s.cell}>
                    <View style={s.cellTop}>
                      <Text style={[s.cellNum, win && s.cellNumWin]}>{v}{r.max !== 100 ? `/${r.max}` : ""}</Text>
                      {win && <Text style={s.star}>✦</Text>}
                    </View>
                    <GrowBar pct={(v / r.max) * 100} delay={800 + j * 90 + i * 60} color={win ? C.gold : C.violet} />
                    <Text style={s.tiny} numberOfLines={1}>{cmp.people[i].name}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </FadeIn>
      ))}

      <FadeIn delay={600 + rows.length * 90} style={{ gap: 12 }}>
        <View style={[s.card, s.verdict]}>
          <Text style={s.kicker}>The verdict</Text>
          {cmp.leader && <Text style={s.leader}>{cmp.leader}</Text>}
          <Divider />
          {cmp.lines.map((l) => <Text key={l} style={s.body}>✦ {l}</Text>)}
        </View>
        <PressableScale onPress={onChange} style={s.ghost} accessibilityLabel="Change who you compare">
          <Text style={s.ghostText}>Change people</Text>
        </PressableScale>
        <Text style={s.caveat}>Charts show patterns, not people. Choose with your eyes open.</Text>
      </FadeIn>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { paddingHorizontal: 16, flexGrow: 1 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: C.ink, fontSize: 34, lineHeight: 36 },
  topTitle: { color: C.mute, fontSize: 14, fontFamily: F.display, letterSpacing: 2 },
  h1: { color: C.ink, fontSize: 26, fontFamily: F.displayBold },
  lede: { color: C.mute, fontSize: 18, lineHeight: 24, fontFamily: F.serif },
  kicker: { color: C.mute, fontSize: 12, fontFamily: F.display, letterSpacing: 2, textTransform: "uppercase", textAlign: "center" },
  incant: { color: C.ink, fontSize: 19, fontFamily: F.serif, textAlign: "center", paddingVertical: 10 },
  pick: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: "rgba(21,19,27,0.92)", borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, padding: 14 },
  pickOn: { borderColor: C.rose, backgroundColor: "rgba(212,175,98,0.10)" },
  pickName: { color: C.ink, fontSize: 16, fontFamily: F.display },
  badge: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: C.cardEdge, alignItems: "center", justifyContent: "center" },
  badgeOn: { backgroundColor: C.rose, borderColor: C.rose },
  badgeText: { color: C.mute, fontSize: 13, fontFamily: F.displayBold },
  badgeTextOn: { color: C.onAccent },
  cols: { flexDirection: "row", gap: 8 },
  colWrap: { flex: 1 },
  col: { alignItems: "center", backgroundColor: "rgba(21,19,27,0.92)", borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 6, gap: 2 },
  colWin: { borderColor: C.gold, backgroundColor: "rgba(212,175,98,0.10)" },
  crown: { color: C.gold, fontSize: 18 },
  colName: { color: C.ink, fontSize: 15, fontFamily: F.display, maxWidth: "100%" },
  colScore: { color: C.ink, fontSize: 32, fontFamily: F.displayBold },
  colLink: { color: C.gold, fontSize: 11, fontFamily: F.display, marginTop: 6 },
  card: { backgroundColor: "rgba(21,19,27,0.92)", borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  rowHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 8 },
  secTitle: { color: C.rose, fontSize: 14, fontFamily: F.display, letterSpacing: 1 },
  cells: { flexDirection: "row", gap: 10 },
  cell: { flex: 1, gap: 4 },
  cellTop: { flexDirection: "row", alignItems: "center", gap: 4 },
  cellNum: { color: C.ink, fontSize: 17, fontFamily: F.display },
  cellNumWin: { color: C.gold },
  star: { color: C.gold, fontSize: 12 },
  verdict: { borderColor: C.rose },
  leader: { color: C.gold, fontSize: 26, fontFamily: F.displayBold, textAlign: "center" },
  body: { color: C.ink, fontSize: 15, lineHeight: 22 },
  small: { color: C.mute, fontSize: 13 },
  tiny: { color: C.mute, fontSize: 11 },
  err: { color: C.warn, fontSize: 14, textAlign: "center", padding: 16 },
  cta: { backgroundColor: C.rose, borderRadius: 16, overflow: "hidden", paddingVertical: 17, alignItems: "center", paddingHorizontal: 12 },
  ctaText: { color: C.onAccent, fontSize: 15, fontFamily: F.displayBold, letterSpacing: 1, textAlign: "center" },
  ghost: { borderColor: C.cardEdge, borderWidth: 1, borderRadius: 16, paddingVertical: 15, alignItems: "center" },
  ghostText: { color: C.ink, fontSize: 15, fontFamily: F.display },
  caveat: { color: C.mute, fontSize: 12, textAlign: "center", marginTop: 4 },
});
