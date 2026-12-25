// Your birth details and saved projects, kept only on this device.
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { buildChart, resolveBirth, type Chart } from "@kissmet/engine";
import type { City } from "./cities";

export interface Me {
  /** What to call you. */
  name: string;
  /** Full birth name, for the name numbers. Optional. */
  fullName: string;
  date: string;
  time: string;
  city: City | null;
}

export interface Project {
  id: string;
  name: string;
  /** Founding, incorporation or launch date. */
  date: string;
}

interface State { ready: boolean; me: Me | null; projects: Project[] }

const KEY = "aether.v1";
let state: State = { ready: false, me: null, projects: [] };
const subs = new Set<(s: State) => void>();
const emit = () => subs.forEach((f) => f(state));

async function save() {
  try { await AsyncStorage.setItem(KEY, JSON.stringify({ me: state.me, projects: state.projects })); } catch { /* storage full or blocked */ }
}

export async function loadStore() {
  if (state.ready) return;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : {};
    state = { ready: true, me: v.me ?? null, projects: Array.isArray(v.projects) ? v.projects : [] };
  } catch {
    state = { ...state, ready: true };
  }
  emit();
}

export function setMe(me: Me) { state = { ...state, me }; emit(); save(); }
export function addProject(p: Omit<Project, "id">): Project {
  const proj = { ...p, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` };
  state = { ...state, projects: [...state.projects, proj] }; emit(); save();
  return proj;
}
export function removeProject(id: string) { state = { ...state, projects: state.projects.filter((p) => p.id !== id) }; emit(); save(); }
export function clearAll() { state = { ready: true, me: null, projects: [] }; emit(); AsyncStorage.removeItem(KEY).catch(() => {}); }

export function useStore(): State {
  const [s, set] = useState(state);
  useEffect(() => { subs.add(set); return () => { subs.delete(set); }; }, []);
  return s;
}

export const deviceTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; } };
export const tzOf = (me: Me) => me.city?.tz ?? deviceTz();

/** The chart for your birth details, or null if they don't parse. */
export function chartOf(me: Me): Chart | null {
  try {
    return buildChart(resolveBirth({ date: me.date, time: me.time || undefined, tz: tzOf(me), lat: me.city?.lat, lon: me.city?.lon }));
  } catch { return null; }
}

export function projectChart(p: Project, tz: string): Chart | null {
  try { return buildChart(resolveBirth({ date: p.date, tz })); } catch { return null; }
}

/** Today's date where you are, YYYY-MM-DD. */
export const todayIn = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());

/** True for a real, past YYYY-MM-DD date after 1900. */
export function validDate(s: string, allowFuture = false): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== s) return false;
  return s >= "1900-01-01" && (allowFuture || t <= Date.now());
}
export const validTime = (s: string) => s === "" || /^([01]?\d|2[0-3]):[0-5]\d$/.test(s);
