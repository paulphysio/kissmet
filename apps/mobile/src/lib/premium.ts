// Free vs premium. Everything is free until the chat server says payments are
// switched on (it reports this at GET /). Then the full report and synastry
// need Premium (monthly) or a one-off unlock for that match.
// Passes are signed by the server and kept on this phone.
import { useEffect, useState } from "react";
import { Linking, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Person } from "@kissmet/engine";
import { CHAT_URL } from "./chat";

export interface Price { amount: number; currency: string; interval?: string }
export interface ServerInfo { rooms: boolean; ask: boolean; pay: { premium: Price | null; report: Price | null } | null }
export interface SavedPass { pass: string; plan: "premium" | "report"; pair?: string; exp: number }

// ---- What the server offers ----------------------------------------------------

let info: ServerInfo | null = null;
let infoLoading: Promise<ServerInfo | null> | null = null;
export function loadServerInfo(): Promise<ServerInfo | null> {
  if (!CHAT_URL) return Promise.resolve(null);
  infoLoading ??= fetch(`${CHAT_URL}/`)
    .then((r) => r.json() as Promise<ServerInfo>)
    .then((x) => { info = x; emit(); return x; })
    .catch(() => { infoLoading = null; return null; });
  return infoLoading;
}

// ---- Passes ------------------------------------------------------------------------

const KEY = "kissmet.passes.v1";
let passes: SavedPass[] = [];
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function loadPasses(): Promise<void> {
  loading ??= AsyncStorage.getItem(KEY)
    .then((raw) => { const x: unknown = raw ? JSON.parse(raw) : []; passes = Array.isArray(x) ? (x as SavedPass[]) : []; })
    .catch(() => { passes = []; })
    .finally(emit);
  return loading;
}
function persist() { emit(); AsyncStorage.setItem(KEY, JSON.stringify(passes)).catch(() => {}); }
function keep(p: SavedPass) {
  passes = [...passes.filter((x) => !(x.plan === p.plan && x.pair === p.pair)), p];
  persist();
}

/** An opaque, stable key for a pair (order doesn't matter). Never sent with names or dates. */
export function pairKey(a: Person, b: Person): string {
  const s = [`${a.name.trim().toLowerCase()}|${a.birth.date}`, `${b.name.trim().toLowerCase()}|${b.birth.date}`].sort().join("~");
  const fnv = (seed: number) => {
    let h = seed >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(16).padStart(8, "0");
  };
  return fnv(2166136261) + fnv(0x811c9dc5 ^ 0x5bd1e995) + fnv(1315423911) + fnv(2654435761);
}

export const hasPremium = (now = Date.now()) => passes.some((p) => p.plan === "premium" && p.exp > now);
export const hasPair = (pair: string, now = Date.now()) => hasPremium(now) || passes.some((p) => p.plan === "report" && p.pair === pair && p.exp > now);
export const paymentsOn = () => Boolean(info?.pay);

/** Whether a match's full report and synastry are open. Always true while payments are off. */
export function useAccess(pair: string | null) {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    subs.add(f);
    loadPasses();
    loadServerInfo();
    return () => { subs.delete(f); };
  }, []);
  const open = !info?.pay || (pair ? hasPair(pair) : hasPremium());
  return { open, info, premium: hasPremium() };
}

export class PayError extends Error {}

async function post<T>(path: string, body: unknown): Promise<T> {
  if (!CHAT_URL) throw new PayError("Payments aren't switched on yet.");
  let res: Response;
  try {
    res = await fetch(`${CHAT_URL}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch { throw new PayError("Can't reach Kissmet. Check your connection."); }
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) throw new PayError(data.error ?? "Something went wrong.");
  return data;
}

/** Sends the browser to Stripe's payment page. */
export async function startCheckout(plan: "premium" | "report", pair?: string) {
  const { url } = await post<{ url: string }>("/pay/checkout", { plan, pair });
  if (Platform.OS === "web") window.location.href = url;
  else await Linking.openURL(url);
}

/** Called when Stripe sends the browser back with ?session_id=. */
export async function finishCheckout(session: string): Promise<SavedPass> {
  const r = await post<SavedPass>("/pay/verify", { session });
  keep({ pass: r.pass, plan: r.plan, pair: r.pair, exp: r.exp });
  return r;
}

/** Tops up a monthly pass that is close to its end. Called at launch. */
export async function renewPasses() {
  await loadPasses();
  const soon = Date.now() + 5 * 24 * 3600 * 1000;
  for (const p of passes.filter((x) => x.plan === "premium" && x.exp < soon)) {
    try {
      const r = await post<SavedPass>("/pay/check", { pass: p.pass });
      keep({ pass: r.pass, plan: r.plan, pair: r.pair, exp: r.exp });
    } catch (e) {
      if (e instanceof PayError && e.message === "Premium has ended.") { passes = passes.filter((x) => x !== p); persist(); }
    }
  }
}

export function priceText(p: Price | null | undefined): string {
  if (!p) return "";
  const money = new Intl.NumberFormat(undefined, { style: "currency", currency: p.currency.toUpperCase() }).format(p.amount / 100);
  return p.interval ? `${money} a ${p.interval}` : money;
}

export function clearPasses() { passes = []; emit(); AsyncStorage.removeItem(KEY).catch(() => {}); }
