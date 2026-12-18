// Private two-person chats. The phone makes the room id, the invite and its
// own token, keeps them here (AsyncStorage) and talks to the chat server's
// /room endpoint. The server only ever sees codenames, two yes/no answers and
// the messages, which delete themselves after 24 hours.
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getRandomBytes } from "expo-crypto";
import { CHAT_URL } from "./chat";

export const ROOMS_ON = Boolean(CHAT_URL);
export const SITE_URL = "https://kissmet.expo.app";

export interface SavedRoom {
  room: string;
  token: string;
  /** Only kept by the person who made the invite, until the other joins. */
  invite?: string;
  /** The saved person this chat is with, on this phone. */
  profileId?: string;
  partner?: string;
  intimacy?: boolean;
  created: number;
}

export interface RoomView {
  me: { name: string; adult: boolean; optIn: boolean };
  them: { joined: false } | { joined: true; name: string; seen: number };
  intimacy: boolean;
  messages: { id: string; mine: boolean; text: string; at: number }[];
  expiresAfterMs: number;
}

export class RoomError extends Error {
  constructor(message: string, public gone = false) { super(message); }
}

const KEY = "kissmet.rooms.v1";
let list: SavedRoom[] = [];
let ready = false;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function loadRooms(): Promise<void> {
  loading ??= AsyncStorage.getItem(KEY)
    .then((raw) => { const x: unknown = raw ? JSON.parse(raw) : []; list = Array.isArray(x) ? (x as SavedRoom[]) : []; })
    .catch(() => { list = []; })
    .finally(() => { ready = true; emit(); });
  return loading;
}
function persist() {
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify(list)).catch(() => {});
}
const update = (room: string, patch: Partial<SavedRoom>) => {
  list = list.map((r) => (r.room === room ? { ...r, ...patch } : r));
  persist();
};
const remove = (room: string) => { list = list.filter((r) => r.room !== room); persist(); };

export const getRoom = (room: string) => list.find((r) => r.room === room);
export const roomForProfile = (profileId: string) => list.find((r) => r.profileId === profileId);

export function useRooms() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    subs.add(f);
    loadRooms();
    return () => { subs.delete(f); };
  }, []);
  return { ready, rooms: list };
}

const hex = (bytes: number) =>
  Array.from(getRandomBytes(bytes), (b) => b.toString(16).padStart(2, "0")).join("");

/** 18 or over today, from a YYYY-MM-DD birth date. */
export function isAdult(birthDate: string, now = new Date()): boolean {
  const [y, m, d] = birthDate.split("-").map(Number);
  if (!y || !m || !d) return false;
  const age = now.getFullYear() - y - (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d) ? 1 : 0);
  return age >= 18;
}

export const inviteLink = (r: SavedRoom) => (r.invite ? `${SITE_URL}/join?r=${r.room}&i=${r.invite}` : "");

/** Reads ?r=&i= from an invite link or the join screen's params. */
export function parseInvite(r?: string, i?: string): { room: string; invite: string } | null {
  return r && i && /^[0-9a-f]{32}$/.test(r) && /^[0-9a-f]{32}$/.test(i) ? { room: r, invite: i } : null;
}

async function call(body: Record<string, unknown>): Promise<RoomView & { deleted?: boolean }> {
  if (!CHAT_URL) throw new RoomError("Private chats switch on once the chat server is set up.");
  let res: Response;
  try {
    res = await fetch(`${CHAT_URL}/room`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new RoomError("Can't reach Kissmet. Check your connection.");
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string } & RoomView;
  if (!res.ok) throw new RoomError(data.error ?? "Something went wrong.", res.status === 410 || res.status === 403);
  return data;
}

/** Makes a room for a saved person and returns it, with an invite link to send. */
export async function createRoom(opts: { myName: string; myBirthDate: string; profileId?: string; partner?: string }): Promise<SavedRoom> {
  const r: SavedRoom = { room: hex(16), token: hex(32), invite: hex(16), profileId: opts.profileId, partner: opts.partner, created: Date.now() };
  await call({ room: r.room, op: "create", invite: r.invite, token: r.token, name: opts.myName, adult: isAdult(opts.myBirthDate), optIn: false });
  list = [r, ...list.filter((x) => x.profileId !== opts.profileId || !opts.profileId)];
  persist();
  return r;
}

export async function joinRoom(opts: { room: string; invite: string; myName: string; myBirthDate: string }): Promise<SavedRoom> {
  const existing = getRoom(opts.room);
  if (existing) return existing;
  const r: SavedRoom = { room: opts.room, token: hex(32), created: Date.now() };
  const v = await call({ room: r.room, op: "join", invite: opts.invite, token: r.token, name: opts.myName, adult: isAdult(opts.myBirthDate), optIn: false });
  if (v.them.joined) r.partner = v.them.name;
  list = [r, ...list];
  persist();
  return r;
}

/** Fetches the room; keeps the local copy in step (partner name, unlock, invite used). */
export async function roomState(r: SavedRoom, since = 0): Promise<RoomView> {
  try {
    const v = await call({ room: r.room, op: "state", token: r.token, since });
    const patch: Partial<SavedRoom> = {};
    if (v.them.joined && r.invite) patch.invite = undefined;
    if (v.them.joined && !r.partner) patch.partner = v.them.name;
    if (v.intimacy !== Boolean(r.intimacy)) patch.intimacy = v.intimacy;
    if (Object.keys(patch).length) update(r.room, patch);
    return v;
  } catch (e) {
    if (e instanceof RoomError && e.gone) remove(r.room);
    throw e;
  }
}

export const sendMessage = (r: SavedRoom, text: string) => call({ room: r.room, op: "send", token: r.token, text });

export async function setOptIn(r: SavedRoom, optIn: boolean) {
  const v = await call({ room: r.room, op: "prefs", token: r.token, optIn });
  update(r.room, { intimacy: v.intimacy });
  return v;
}

/** Links a joined chat to one of your saved people, so the report can find it. */
export const linkRoom = (room: string, profileId: string) => update(room, { profileId });

/** Deletes the chat on the server, for both people, and forgets it here. */
export async function leaveRoom(r: SavedRoom) {
  try { await call({ room: r.room, op: "leave", token: r.token }); } catch (e) { if (!(e instanceof RoomError && e.gone)) throw e; }
  remove(r.room);
}

/** Forgets every chat on this phone (used by "Delete all my data"). Tries to delete them on the server too. */
export async function clearRooms() {
  const old = list;
  list = [];
  persist();
  await Promise.all(old.map((r) => call({ room: r.room, op: "leave", token: r.token }).catch(() => {})));
}
