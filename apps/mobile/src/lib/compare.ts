// Compare you with two or three people, side by side. Pure logic, so it can be
// tested: the engine scores each pair, this picks out who wins what.
import { compatibility, type Compatibility, type Person } from "@kissmet/engine";

export interface CompareRow {
  key: string;
  label: string;
  hint: string;
  values: number[];   // one per person, 0–100 (Vedic shown out of 36)
  max: number;        // 100, or 36 for the Vedic match
  best: number[];     // indexes of the winner(s); empty if everyone ties
}

export interface Comparison {
  people: { name: string; c: Compatibility }[];
  rows: CompareRow[];
  lines: string[];    // the verdict, in plain words
  leader: string | null; // whoever wins the most rows, if anyone clearly does
}

type Pick = (c: Compatibility) => number;
const ROWS: { key: string; label: string; hint: string; get: Pick; max?: number; line?: (name: string) => string }[] = [
  { key: "chemistry", label: "Chemistry", hint: "The spark", get: (c) => c.readings.chemistry, line: (n) => `Most spark: ${n}.` },
  { key: "communication", label: "Communication", hint: "How easily you talk", get: (c) => c.systems.western.themes.communication, line: (n) => `Easiest to talk to: ${n}.` },
  { key: "emotional", label: "Emotional bond", hint: "Feeling understood", get: (c) => c.systems.western.themes.emotional, line: (n) => `Understands you best: ${n}.` },
  { key: "commitment", label: "Commitment", hint: "Staying power", get: (c) => c.systems.western.themes.commitment },
  { key: "marriage", label: "Marriage potential", hint: "Built to last", get: (c) => c.readings.marriagePotential, line: (n) => `Most marriage material: ${n}.` },
  { key: "soulmate", label: "Soulmate", hint: "That 'known you forever' feeling", get: (c) => c.readings.soulmate },
  { key: "karmic", label: "Karmic bond", hint: "Lessons together", get: (c) => c.readings.karmicBond },
  { key: "peace", label: "Least drama", hint: "Fewer clashes", get: (c) => 100 - c.systems.western.themes.friction, line: (n) => `Least drama: ${n}.` },
  { key: "vedic", label: "Vedic match", hint: "Gunas out of 36", get: (c) => Math.round(c.systems.vedic.total * 10) / 10, max: 36 },
];

const winners = (values: number[]) => {
  const top = Math.max(...values);
  const idx = values.flatMap((v, i) => (v === top ? [i] : []));
  return idx.length === values.length ? [] : idx;
};

export function comparePeople(me: Person, others: Person[]): Comparison {
  if (others.length < 2 || others.length > 3) throw new Error("Compare needs two or three people");
  const people = others.map((o) => ({ name: o.name, c: compatibility(me, o) }));
  const overall: CompareRow = {
    key: "overall", label: "Overall", hint: "All four systems together",
    values: people.map((p) => p.c.overall), max: 100, best: [],
  };
  overall.best = winners(overall.values);
  const rows = [overall, ...ROWS.map((r) => {
    const values = people.map((p) => r.get(p.c));
    return { key: r.key, label: r.label, hint: r.hint, values, max: r.max ?? 100, best: winners(values) };
  })];

  // Who wins the most rows (sole wins only).
  const wins = people.map((_, i) => rows.filter((r) => r.best.length === 1 && r.best[0] === i).length);
  const most = Math.max(...wins);
  const leaders = wins.flatMap((w, i) => (w === most ? [i] : []));
  const leader = most > 0 && leaders.length === 1 ? people[leaders[0]].name : null;

  const lines: string[] = [];
  const names = (idx: number[]) => idx.map((i) => people[i].name).join(" and ");
  lines.push(overall.best.length
    ? `Best match overall: ${names(overall.best)} (${Math.max(...overall.values)}).`
    : `All tied overall at ${overall.values[0]}.`);
  for (const r of ROWS) {
    const row = rows.find((x) => x.key === r.key)!;
    if (r.line && row.best.length) lines.push(r.line(names(row.best)));
  }
  if (leader) lines.push(`${leader} wins ${most} of ${rows.length} categories.`);
  else lines.push("No one wins everything. Each brings something different.");
  return { people, rows, lines, leader };
}
