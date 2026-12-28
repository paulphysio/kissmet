// Lucky days to launch, invest, sign, raise or hire: for you, or you plus a
// project's founding chart. Best days, days to avoid, and a date checker.
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/components/text";
import { Redirect } from "expo-router";
import { Button, Card, Chip, FadeIn, H1, Page, u } from "@/components/ui";
import { best, GOALS, scanDays, scoreDay, worst, type Day, type Goal, type LuckyInput } from "@/lib/lucky";
import { addProject, chartOf, projectChart, removeProject, todayIn, tzOf, useStore, validDate } from "@/lib/store";
import { C, label } from "@/lib/theme";

const WINDOWS = [30, 60, 90];
const pretty = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default function Lucky() {
  const { ready, me, projects } = useStore();
  const [goal, setGoal] = useState<Goal>("launch");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [days, setDays] = useState(60);
  const [result, setResult] = useState<{ key: string; days: Day[] } | null>(null);
  const [adding, setAdding] = useState(false);
  const [pName, setPName] = useState("");
  const [pDate, setPDate] = useState("");
  const [pErr, setPErr] = useState("");
  const [check, setCheck] = useState("");

  const tz = me ? tzOf(me) : "UTC";
  const chart = useMemo(() => (me ? chartOf(me) : null), [me]);
  const project = projects.find((p) => p.id === projectId) ?? null;
  const input = useMemo<LuckyInput | null>(() => {
    if (!chart) return null;
    const pc = project ? projectChart(project, tz) : null;
    return { me: chart, goal, tz, project: pc && project ? { name: project.name, chart: pc } : undefined };
  }, [chart, goal, tz, project]);

  // Scan after the screen paints, so choosing a chip never freezes the page.
  const key = `${goal}|${projectId}|${days}|${me?.date}|${me?.time}|${tz}`;
  useEffect(() => {
    if (!input) return;
    const t = setTimeout(() => setResult({ key, days: scanDays(input, todayIn(tz), days) }), 30);
    return () => clearTimeout(t);
  }, [input, days, tz, key]);
  const scan = result?.key === key ? result.days : null;

  if (ready && !me) return <Redirect href="/me" />;
  const g = GOALS.find((x) => x.id === goal)!;
  const checked = input && validDate(check, true) ? scoreDay(input, check) : null;

  const saveProject = () => {
    if (!pName.trim()) return setPErr("Give the project a name.");
    if (!validDate(pDate, true)) return setPErr("Founding date should look like 2024-03-01.");
    const p = addProject({ name: pName.trim(), date: pDate });
    setProjectId(p.id); setAdding(false); setPName(""); setPDate(""); setPErr("");
  };

  return (
    <Page title="Lucky days">
      <H1>When to {g.verb}</H1>
      <Text style={u.small}>Timing from your chart{project ? ` and ${project.name}'s` : ""}: transits, retrogrades, the Moon and your day numbers. Guidance for timing, not financial advice.</Text>

      <Card title="Goal">
        <View style={s.chips}>{GOALS.map((x) => <Chip key={x.id} on={goal === x.id} onPress={() => setGoal(x.id)}>{x.label}</Chip>)}</View>
      </Card>

      <Card title="For">
        <View style={s.chips}>
          <Chip on={!projectId} onPress={() => setProjectId(null)}>Just me</Chip>
          {projects.map((p) => <Chip key={p.id} on={projectId === p.id} onPress={() => setProjectId(p.id)}>{p.name}</Chip>)}
          <Chip on={adding} onPress={() => setAdding(!adding)}>+ Project</Chip>
        </View>
        {adding ? (
          <View style={{ gap: 8 }}>
            <Text style={u.small}>A project has a chart too: use the day it was founded, incorporated or first launched.</Text>
            <TextInput style={s.input} value={pName} onChangeText={setPName} placeholder="Project name" placeholderTextColor={C.faint} accessibilityLabel="Project name" />
            <TextInput style={s.input} value={pDate} onChangeText={setPDate} placeholder="Founding date: 2024-03-01" placeholderTextColor={C.faint} accessibilityLabel="Founding date" keyboardType="numbers-and-punctuation" />
            {pErr ? <Text style={s.err}>{pErr}</Text> : null}
            <Button onPress={saveProject}>Add project</Button>
          </View>
        ) : null}
        {project ? <Text style={s.remove} onPress={() => { removeProject(project.id); setProjectId(null); }} accessibilityRole="button">Remove {project.name}</Text> : null}
      </Card>

      <View style={s.chips}>{WINDOWS.map((w) => <Chip key={w} on={days === w} onPress={() => setDays(w)}>{`Next ${w} days`}</Chip>)}</View>

      {!scan ? <Card><Text style={u.small}>Reading the sky…</Text></Card> : (
        <>
          {best(scan, 5).map((d, i) => <DayCard key={d.date} d={d} first={i === 0} delay={i * 60} />)}
          <Card title="Days to avoid" delay={320}>
            {worst(scan, 3).map((d) => (
              <View key={d.date} style={{ gap: 2 }}>
                <Text style={u.rowTitle}>{d.weekday} {pretty(d.date)} · {d.score}</Text>
                <Text style={u.small}>{d.warnings.join(" · ") || "A flat, unhelpful sky."}</Text>
              </View>
            ))}
          </Card>
        </>
      )}

      <Card title="Check a date" delay={360}>
        <TextInput style={s.input} value={check} onChangeText={setCheck} placeholder="2027-03-14" placeholderTextColor={C.faint} accessibilityLabel="Date to check" keyboardType="numbers-and-punctuation" />
        {checked ? <DayBody d={checked} /> : <Text style={u.small}>Type a date to see how it scores for this goal.</Text>}
      </Card>
    </Page>
  );
}

function DayCard({ d, first, delay }: { d: Day; first: boolean; delay: number }) {
  return (
    <FadeIn delay={delay}>
      <View style={[s.day, first && s.dayFirst]}>
        <View style={s.dayHead}>
          <View style={{ flex: 1 }}>
            <Text style={[s.dayLabel, first && { color: C.onInk }]}>{first ? "Best day" : d.verdict}</Text>
            <Text style={[s.dayDate, first && { color: C.onInk }]}>{d.weekday} {pretty(d.date)}</Text>
          </View>
          <Text style={[s.score, first && { color: C.onInk }]}>{d.score}</Text>
        </View>
        <DayBody d={d} dark={first} />
      </View>
    </FadeIn>
  );
}

function DayBody({ d, dark }: { d: Day; dark?: boolean }) {
  const ink = dark ? C.onInk : C.ink;
  return (
    <View style={{ gap: 6 }}>
      {!dark ? <Text style={[u.rowTitle, { color: ink }]}>{d.verdict} · {d.score}/100</Text> : null}
      {d.reasons.map((r) => <Text key={r} style={[s.line, { color: ink }]}>+ {r}</Text>)}
      {d.warnings.map((r) => <Text key={r} style={[s.line, { color: ink, opacity: 0.7 }]}>− {r}</Text>)}
      <Text style={[s.line, { color: ink, fontWeight: "700" }]}>Best hour: {d.hour}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  input: { borderColor: C.edge, borderWidth: 1, color: C.ink, fontSize: 16, paddingHorizontal: 12, paddingVertical: 11, backgroundColor: C.bg },
  err: { color: C.ink, borderLeftColor: C.ink, borderLeftWidth: 3, paddingLeft: 10 },
  remove: { color: C.mute, fontSize: 13, textDecorationLine: "underline" },
  day: { borderColor: C.edge, borderWidth: 1, backgroundColor: C.card, padding: 16, gap: 10 },
  dayFirst: { backgroundColor: C.ink, borderColor: C.ink },
  dayHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  dayLabel: { ...label, fontSize: 10, color: C.mute },
  dayDate: { color: C.ink, fontSize: 19, fontWeight: "600", marginTop: 2 },
  score: { color: C.ink, fontSize: 34, fontWeight: "700", letterSpacing: -1 },
  line: { fontSize: 14, lineHeight: 20 },
});
