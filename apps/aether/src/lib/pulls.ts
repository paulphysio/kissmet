// Your pulls, saved on this device. Paid pulls also get real devnet test tokens in your wallet
// (see payout.ts); practice pulls and "cash out" are tracked here only.
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Sign } from "@kissmet/engine";
import type { Pull, Tier } from "./gacha";
import type { Pick } from "./basket";
import type { Token } from "./payout";

export type PullMode = "paid" | "practice" | "gift";
export interface SavedPull {
  id: string;
  at: number;
  sign: Sign;
  tier: Tier;
  mode: PullMode;
  /** Devnet signature of the payment, when there was one. */
  sig?: string;
  /** The memo the payment had to carry, to re-check it on chain. */
  memo?: string;
  /** Gifts: a sealed pull or an exact amount. */
  kind?: "sealed" | "exact";
  pull: Pull;
  /** Today's basket and lucky number the pull was drawn from, when it had one. */
  pick?: Pick | null;
  status: "kept" | "cashed";
  /** For gifts: who sent it and their note. */
  from?: string;
  note?: string;
  /** Test tokens sent to a wallet by the payout server. */
  payout?: { state: "sending" | "done"; to: string; sig: string; tokens: Token[] };
}

const KEY = "aether.pulls.v1";
let list: SavedPull[] = [];
let ready = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const save = () => { AsyncStorage.setItem(KEY, JSON.stringify(list)).catch(() => {}); };

export async function loadPulls() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) list = JSON.parse(raw);
  } catch { /* start empty */ }
  ready = true;
  emit();
}

export function usePulls(): { ready: boolean; list: SavedPull[] } {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    subs.add(f);
    return () => { subs.delete(f); };
  }, []);
  return { ready, list };
}

export const findPull = (id: string) => list.find((p) => p.id === id) ?? null;

/** Add a pull once (a signature can only be pulled once on this device). */
export function addPull(p: SavedPull) {
  if (list.some((x) => x.id === p.id)) return;
  list = [p, ...list];
  emit();
  save();
}

export function setStatus(id: string, status: SavedPull["status"]) {
  list = list.map((p) => (p.id === id ? { ...p, status } : p));
  emit();
  save();
}

export function setPayout(id: string, payout: SavedPull["payout"]) {
  list = list.map((p) => (p.id === id ? { ...p, payout } : p));
  emit();
  save();
}

export function clearPulls() { list = []; emit(); AsyncStorage.removeItem(KEY).catch(() => {}); }
