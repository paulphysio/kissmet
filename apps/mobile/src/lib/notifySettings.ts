// When the daily notification arrives and, optionally, one person it also
// mentions. Kept on this phone only.
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface NotifySettings { hour: number; personId: string | null }

const KEY = "kissmet.notify.v1";
let value: NotifySettings | null = null;
let ready = false;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function loadNotify(): Promise<NotifySettings | null> {
  loading ??= AsyncStorage.getItem(KEY)
    .then((raw) => {
      const x = raw ? (JSON.parse(raw) as Partial<NotifySettings>) : null;
      value = x && typeof x.hour === "number" ? { hour: x.hour, personId: typeof x.personId === "string" ? x.personId : null } : null;
    })
    .catch(() => { value = null; })
    .finally(() => { ready = true; emit(); });
  return loading.then(() => value);
}

export function setNotify(v: NotifySettings | null) {
  value = v;
  emit();
  if (v) AsyncStorage.setItem(KEY, JSON.stringify(v)).catch(() => {});
  else AsyncStorage.removeItem(KEY).catch(() => {});
}

export function useNotifySettings() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    subs.add(f);
    loadNotify();
    return () => { subs.delete(f); };
  }, []);
  return { ready, settings: value };
}

export const getNotify = () => value;
