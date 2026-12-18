// Meet: the phone side. Keeps your Meet token here; talks to /meet.
// Joining sends your codename, gender, who you'd like to meet, a short bio,
// your city and your birth details (so the server can score matches).
// Others only ever see your codename, age, city, sun sign, bio and score.
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getRandomBytes } from "expo-crypto";
import type { PersonDraft } from "@/components/PersonForm";
import { CHAT_URL } from "./chat";
import { createRoom, joinRoom } from "./rooms";

export type Gender = "woman" | "man" | "nonbinary";
export const GENDERS: { value: Gender; label: string; plural: string }[] = [
  { value: "woman", label: "Woman", plural: "Women" },
  { value: "man", label: "Man", plural: "Men" },
  { value: "nonbinary", label: "Non-binary", plural: "Non-binary people" },
];
export interface MeetCard { id: string; name: string; age: number; city: string; sun: string; bio: string; score?: number; said?: boolean; at?: number }
export interface MeetMe extends MeetCard { gender: Gender; seeking: Gender[]; hidden?: boolean }
export type ReportReason = "fake" | "rude" | "underage" | "spam" | "other";

const KEY = "kissmet.meet.v1";
let token: string | null = null;
let ready = false;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function loadMeet(): Promise<void> {
  loading ??= AsyncStorage.getItem(KEY)
    .then((raw) => { const x = raw ? (JSON.parse(raw) as { token?: string }) : null; token = typeof x?.token === "string" ? x.token : null; })
    .catch(() => { token = null; })
    .finally(() => { ready = true; emit(); });
  return loading;
}
function save(t: string | null) {
  token = t; emit();
  if (t) AsyncStorage.setItem(KEY, JSON.stringify({ token: t })).catch(() => {});
  else AsyncStorage.removeItem(KEY).catch(() => {});
}
export function useMeet() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    subs.add(f);
    loadMeet();
    return () => { subs.delete(f); };
  }, []);
  return { ready, joined: Boolean(token) };
}

export class MeetError extends Error { constructor(m: string, public status = 0) { super(m); } }

async function call<T>(body: Record<string, unknown>): Promise<T> {
  if (!CHAT_URL) throw new MeetError("Meet switches on once the Kissmet server is set up.");
  let res: Response;
  try {
    res = await fetch(`${CHAT_URL}/meet`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch { throw new MeetError("Can't reach Kissmet. Check your connection."); }
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    if (res.status === 404 && body.op === "me") save(null);
    throw new MeetError(data.error ?? "Something went wrong.", res.status);
  }
  return data;
}
const hex = (n: number) => Array.from(getRandomBytes(n), (b) => b.toString(16).padStart(2, "0")).join("");
const need = () => { if (!token) throw new MeetError("Join Meet first."); return token; };

export async function joinMeet(me: PersonDraft, opts: { gender: Gender; seeking: Gender[]; bio: string }): Promise<MeetMe> {
  if (!me.city) throw new MeetError("Add your birth place first.");
  const t = token ?? hex(32);
  const r = await call<{ me: MeetMe }>({
    op: "join", token: t, name: me.name, bio: opts.bio, gender: opts.gender, seeking: opts.seeking,
    city: [me.city.name, me.city.country].filter(Boolean).join(", "),
    birth: { date: me.date, time: me.time || undefined, tz: me.city.tz, lat: me.city.lat, lon: me.city.lon },
  });
  save(t);
  return r.me;
}

export const meetMe = () => call<{ me: MeetMe; inbox: number }>({ op: "me", token: need() });
const browseOnce = () => call<{ people: MeetCard[]; more: boolean }>({ op: "browse", token: need() });
/** The server scores a few new people per request (to stay on Cloudflare's free plan), so ask a few times. */
export async function browse(): Promise<{ people: MeetCard[]; more: boolean }> {
  let r = await browseOnce();
  for (let i = 0; i < 6 && r.more && r.people.length < 30; i++) r = await browseOnce();
  return r;
}
export const inbox = () => call<{ hellos: MeetCard[] }>({ op: "inbox", token: need() });
export const block = (who: string) => call({ op: "block", token: need(), who });
export const report = (who: string, reason: ReportReason) => call({ op: "report", token: need(), who, reason });

/** Says hi: makes a private chat on this phone and sends them its invite. */
export async function sayHi(to: MeetCard, myName: string, myBirthDate: string) {
  const r = await createRoom({ myName, myBirthDate, partner: to.name });
  await call({ op: "hi", token: need(), to: to.id, room: r.room, invite: r.invite });
  return r;
}

/** Accepts a hello and joins their chat. Returns the room to open. */
export async function accept(from: MeetCard, myName: string, myBirthDate: string) {
  const r = await call<{ room: string; invite: string }>({ op: "answer", token: need(), from: from.id, accept: true });
  return joinRoom({ room: r.room, invite: r.invite, myName, myBirthDate });
}
export const decline = (from: MeetCard) => call({ op: "answer", token: need(), from: from.id, accept: false });

/** Deletes your Meet profile on the server, and forgets the token here. */
export async function leaveMeet() {
  if (token) { try { await call({ op: "leave", token }); } catch (e) { if (!(e instanceof MeetError && e.status === 404)) throw e; } }
  save(null);
}
