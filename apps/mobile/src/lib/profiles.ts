// Saved people, kept on this phone only (AsyncStorage). A tiny store with
// subscribers so every screen sees the same list.
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { PersonDraft } from "@/components/PersonForm";
import type { QuizAnswers } from "@/lib/witch";
import type { SavedPalm } from "@/lib/palm";
import type { SavedFace } from "@/lib/face";

export interface SavedProfile {
  id: string;
  draft: PersonDraft;
  isMe: boolean;
  quiz?: QuizAnswers;
  palm?: SavedPalm;
  face?: SavedFace;
  updated: number;
}

const KEY = "kissmet.profiles.v1";
let list: SavedProfile[] = [];
let ready = false;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function loadProfiles(): Promise<void> {
  loading ??= AsyncStorage.getItem(KEY)
    .then((raw) => { list = raw ? (JSON.parse(raw) as SavedProfile[]) : []; })
    .catch(() => { list = []; })
    .finally(() => { ready = true; emit(); });
  return loading;
}

function persist() {
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify(list)).catch(() => {});
}

const sameBirth = (a: PersonDraft, b: PersonDraft) =>
  a.name.trim().toLowerCase() === b.name.trim().toLowerCase() && a.date === b.date;

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Sorted: you first, then most recently used. */
export const allProfiles = () => [...list].sort((a, b) => Number(b.isMe) - Number(a.isMe) || b.updated - a.updated);
export const getProfile = (id: string) => list.find((p) => p.id === id);
export const getMeProfile = () => list.find((p) => p.isMe);
export const getMe = () => getMeProfile()?.draft ?? null;

/** Adds or updates a person, matched by codename + birth date. Returns the id. */
export function saveProfile(draft: PersonDraft, opts: { isMe?: boolean; id?: string } = {}): string {
  const found = (opts.id && getProfile(opts.id)) || list.find((p) => sameBirth(p.draft, draft));
  if (opts.isMe) list = list.map((p) => (p.isMe && p !== found ? { ...p, isMe: false } : p));
  if (found) {
    list = list.map((p) => (p === found ? { ...p, draft, isMe: opts.isMe ?? p.isMe, updated: Date.now() } : p));
    persist();
    return found.id;
  }
  const id = newId();
  list = [...list, { id, draft, isMe: Boolean(opts.isMe), updated: Date.now() }];
  persist();
  return id;
}

export function saveQuiz(id: string, quiz: QuizAnswers) {
  list = list.map((p) => (p.id === id ? { ...p, quiz, updated: Date.now() } : p));
  persist();
}

export function savePalm(id: string, palm: SavedPalm) {
  list = list.map((p) => (p.id === id ? { ...p, palm, updated: Date.now() } : p));
  persist();
}

export function saveFace(id: string, face: SavedFace) {
  list = list.map((p) => (p.id === id ? { ...p, face, updated: Date.now() } : p));
  persist();
}

export function deleteProfile(id: string) {
  list = list.filter((p) => p.id !== id);
  persist();
}

/** Removes every saved person, you included, with their quiz, palm and face readings. */
export function clearProfiles() {
  list = [];
  emit();
  AsyncStorage.removeItem(KEY).catch(() => {});
}

/** Re-renders when the saved list changes. */
export function useProfiles() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    subs.add(f);
    loadProfiles();
    return () => { subs.delete(f); };
  }, []);
  return { ready, profiles: allProfiles() };
}
