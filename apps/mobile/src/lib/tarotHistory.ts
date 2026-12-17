// Past tarot readings, kept on this phone only (AsyncStorage). Newest first,
// capped so the list never grows without end. Same tiny-store pattern as profiles.
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { decodeReading, encodeCards, type Drawn, type SavedCard, type SpreadId } from "@/lib/tarot";

export interface SavedTarot {
  id: string;
  spread: SpreadId;
  question: string;
  them?: string;
  cards: SavedCard[];
  at: string; // ISO time it was read
}

const KEY = "kissmet.tarot.v1";
export const MAX_SAVED = 60;
let list: SavedTarot[] = [];
let ready = false;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Keeps only entries that still decode, so bad data never reaches the screen. */
const valid = (x: unknown): x is SavedTarot => {
  const t = x as SavedTarot;
  return typeof t === "object" && t !== null && typeof t.id === "string" && typeof t.at === "string"
    && typeof t.question === "string" && decodeReading(t.spread, t.cards) !== null;
};

export function loadTarot(): Promise<void> {
  loading ??= AsyncStorage.getItem(KEY)
    .then((raw) => { const parsed: unknown = raw ? JSON.parse(raw) : []; list = Array.isArray(parsed) ? parsed.filter(valid) : []; })
    .catch(() => { list = []; })
    .finally(() => { ready = true; emit(); });
  return loading;
}

function persist() {
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify(list)).catch(() => {});
}

export function saveTarot(r: { spread: SpreadId; question: string; them?: string; cards: Drawn[] }): string {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const item: SavedTarot = { id, spread: r.spread, question: r.question.slice(0, 120), cards: encodeCards(r.cards), at: new Date().toISOString() };
  if (r.them) item.them = r.them.slice(0, 20);
  list = [item, ...list].slice(0, MAX_SAVED);
  persist();
  return id;
}

export function deleteTarot(id: string) {
  list = list.filter((x) => x.id !== id);
  persist();
}

export function clearTarot() {
  list = [];
  persist();
}

export const getTarot = (id: string) => list.find((x) => x.id === id);

/** Re-renders when the saved readings change. */
export function useTarotHistory() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    subs.add(f);
    loadTarot();
    return () => { subs.delete(f); };
  }, []);
  return { ready, items: list };
}
