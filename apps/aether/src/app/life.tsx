// Life course: childhood to old age, stage by stage, across eight areas of life.
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/text";
import { Redirect } from "expo-router";
import { Card, Chip, FadeIn, H1, Page, tick, u } from "@/components/ui";
import { DOMAINS, lifeCourse, lifeMarkers, type Domain, type LifeCourse, type Marker } from "@/lib/life";
import { NUM } from "@/lib/numbers";
import { chartOf, todayIn, tzOf, useStore, type Me } from "@/lib/store";
import { C, label } from "@/lib/theme";

// The planet search takes about a second, so keep the result for this session.
const cache = new Map<string, Marker[]>();
const keyOf = (me: Me) => `${me.date}|${me.time}|${me.city?.lat ?? ""}|${me.city?.lon ?? ""}`;

export default function Life() {
  const { ready, me } = useStore();
  const [lc, setLc] = useState<LifeCourse | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [only, setOnly] = useState<Domain | null>(null);
  const chart = useMemo(() => (me ? chartOf(me) : null), [me]);

  useEffect(() => {
    if (!chart || !me) return;
    const t = setTimeout(() => {
      const k = keyOf(me);
      const markers = cache.get(k) ?? lifeMarkers(chart);
      cache.set(k, markers);
      const res = lifeCourse(chart, todayIn(tzOf(me)), markers);
      setLc(res);
      setOpen((o) => o ?? res.stages.find((s) => s.now)?.stage.id ?? null);
    }, 40);
    return () => clearTimeout(t);
  }, [chart, me]);

  if (ready && !me) return <Redirect href="/me" />;
  if (!lc || !chart) return <Page title="Life course"><H1>Your life course</H1><Card><Text style={u.small}>Tracing the planets across your whole life…</Text></Card></Page>;

  const birthYear = chart.birth.local.y;
  const yr = (age: number) => birthYear + Math.floor(age);

  return (
    <Page title="Life course">
      <H1>Your life course</H1>
      <Text style={u.small}>Age {lc.age}. Six stages, read from your numerology chapters and the real dates of the big planetary cycles in your chart.</Text>

      <Card title="Your four chapters" delay={60}>
        {lc.chapters.map((p) => (
          <View key={p.index} style={{ gap: 3 }}>
            <Text style={u.rowTitle}>{`Chapter ${p.index} · age ${p.from}${p.to === null ? "+" : `–${p.to}`} · ${NUM[p.number].name} (${p.number})`}</Text>
            <Text style={u.small}>{`A time for ${NUM[p.number].core}. Challenge: ${NUM[p.challenge].shadow}.`}</Text>
          </View>
        ))}
      </Card>

      <Card title="This year and next" delay={120}>
        {lc.years.map((y) => <Text key={y.year} style={u.body}><Text style={{ fontWeight: "600", color: C.ink }}>{y.year} · {y.number}</Text>  {y.text}</Text>)}
      </Card>

      {lc.upcoming.length ? (
        <Card title="Coming up" delay={180}>
          {lc.upcoming.map((m) => (
            <View key={`${m.title}${m.date}`} style={{ gap: 2 }}>
              <Text style={u.rowTitle}>{m.title} · {m.until && m.until.slice(0, 4) !== m.date.slice(0, 4) ? `${m.date.slice(0, 4)}–${m.until.slice(0, 4)}` : m.date.slice(0, 4)} · age {Math.floor(m.age)}</Text>
              <Text style={u.small}>{m.text}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      <FadeIn delay={220}>
        <View style={s.chips}>
          <Chip on={!only} onPress={() => setOnly(null)}>Everything</Chip>
          {DOMAINS.map((d) => <Chip key={d.id} on={only === d.id} onPress={() => setOnly(d.id)}>{d.label}</Chip>)}
        </View>
      </FadeIn>

      {lc.stages.map((st, i) => {
        const isOpen = only !== null || open === st.stage.id;
        const areas = only ? st.areas.filter((a) => a.id === only) : st.areas;
        return (
          <FadeIn key={st.stage.id} delay={260 + i * 50}>
            <View style={[s.stage, st.now && s.stageNow]}>
              <Pressable
                onPress={() => { tick(); setOpen(open === st.stage.id ? null : st.stage.id); }}
                accessibilityRole="button" accessibilityState={{ expanded: isOpen }}
                accessibilityLabel={`${st.stage.name}, ages ${st.stage.from} to ${st.stage.to - 1}`}
                style={s.stageHead}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={s.ages}>{`Age ${st.stage.from}–${st.stage.to - 1} · ${yr(st.stage.from)}–${yr(st.stage.to - 1)}${st.now ? " · You are here" : ""}`}</Text>
                  <Text style={s.stageName}>{st.stage.name}</Text>
                  <Text style={u.small}>{st.stage.theme}</Text>
                </View>
                <Text style={s.chev}>{isOpen ? "−" : "+"}</Text>
              </Pressable>
              {isOpen ? (
                <View style={{ gap: 12 }}>
                  {areas.map((a) => (
                    <View key={a.id} style={{ gap: 3 }}>
                      <Text style={s.area}>{a.label}</Text>
                      <Text style={u.body}>{a.text}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          </FadeIn>
        );
      })}

      <Text style={u.small}>These are seasons, not fate. Nothing here predicts illness or death; for health, always talk to a doctor. Dates are when each planet is exact; their effect is often felt for a year either side.</Text>
    </Page>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stage: { borderColor: C.edge, borderWidth: 1, backgroundColor: C.card, padding: 16, gap: 14 },
  stageNow: { borderColor: C.ink, borderWidth: 2 },
  stageHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  ages: { ...label, fontSize: 10, color: C.mute },
  stageName: { color: C.ink, fontSize: 22, fontWeight: "600", letterSpacing: -0.3 },
  chev: { color: C.ink, fontSize: 26, fontWeight: "300", width: 24, textAlign: "center" },
  area: { ...label, fontSize: 10, color: C.ink },
});
