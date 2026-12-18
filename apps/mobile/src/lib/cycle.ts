// A private cycle tracker, for you only. Period start dates are kept on this
// phone (AsyncStorage) and never sent anywhere or shown to a match.
// Predictions are simple averages: a rough guide, not medical advice and not
// contraception.
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "kissmet.cycle.v1";
const DAY = 24 * 3600 * 1000;
export const DEFAULT_CYCLE = 28;
export const DEFAULT_PERIOD = 5;

let starts: string[] = []; // YYYY-MM-DD, newest first
let ready = false;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const valid = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

export function loadCycle(): Promise<void> {
  loading ??= AsyncStorage.getItem(KEY)
    .then((raw) => { const x: unknown = raw ? JSON.parse(raw) : []; starts = Array.isArray(x) ? x.filter(valid) : []; })
    .catch(() => { starts = []; })
    .finally(() => { ready = true; emit(); });
  return loading;
}
function persist() { emit(); AsyncStorage.setItem(KEY, JSON.stringify(starts)).catch(() => {}); }

export function logStart(date: string) {
  if (!valid(date) || starts.includes(date)) return;
  starts = [...starts, date].sort().reverse().slice(0, 24);
  persist();
}
export function removeStart(date: string) { starts = starts.filter((d) => d !== date); persist(); }
export function clearCycle() { starts = []; emit(); AsyncStorage.removeItem(KEY).catch(() => {}); }

export function useCycle() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    subs.add(f);
    loadCycle();
    return () => { subs.delete(f); };
  }, []);
  return { ready, starts };
}

const toMs = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export type Phase = "period" | "follicular" | "ovulation" | "luteal";
export interface CycleInfo { length: number; day: number; phase: Phase; next: string; daysToNext: number; fromHistory: boolean }

/** Average gap between logged starts (21–40 days only), or 28 if there's not enough history. */
export function cycleLength(list: string[]): { length: number; fromHistory: boolean } {
  const gaps: number[] = [];
  for (let i = 0; i < list.length - 1 && gaps.length < 6; i++) {
    const g = Math.round((toMs(list[i]) - toMs(list[i + 1])) / DAY);
    if (g >= 21 && g <= 40) gaps.push(g);
  }
  return gaps.length ? { length: Math.round(gaps.reduce((s, x) => s + x, 0) / gaps.length), fromHistory: true } : { length: DEFAULT_CYCLE, fromHistory: false };
}

export function cycleInfo(list: string[], today: string): CycleInfo | null {
  const sorted = [...list].filter((d) => d <= today).sort().reverse();
  if (!sorted.length) return null;
  const { length, fromHistory } = cycleLength(sorted);
  const since = Math.round((toMs(today) - toMs(sorted[0])) / DAY);
  const day = (since % length) + 1;
  const ovu = length - 14; // ovulation is usually ~14 days before the next period
  const phase: Phase = day <= DEFAULT_PERIOD ? "period" : Math.abs(day - ovu) <= 1 ? "ovulation" : day < ovu ? "follicular" : "luteal";
  const nextMs = toMs(sorted[0]) + (Math.floor(since / length) + 1) * length * DAY;
  return { length, day, phase, next: fromMs(nextMs), daysToNext: Math.round((nextMs - toMs(today)) / DAY), fromHistory };
}

export const PHASE: Record<Phase, { title: string; note: string }> = {
  period: { title: "Period", note: "Energy can dip. Rest, warmth and iron-rich food help. Be kind to yourself." },
  follicular: { title: "Follicular phase", note: "Energy usually rises. A good stretch for plans, people and new things." },
  ovulation: { title: "Around ovulation", note: "Many people feel most social and confident here." },
  luteal: { title: "Luteal phase", note: "You may want more quiet and comfort, especially near the end. Plan gentler days." },
};
