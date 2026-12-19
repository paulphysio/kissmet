// Typed questions go to the Kissmet chat server (apps/chat-worker), which holds
// the API key. Free users get a few a day; the count lives on this phone.
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Person } from "@kissmet/engine";
import type { Answer } from "@/lib/answers";
import { isPalmReading, type PalmReading } from "@/lib/palm";
import { isFaceReading, type FaceReading } from "@/lib/face";

/** Set in apps/mobile/.env as EXPO_PUBLIC_CHAT_URL=https://kissmet-chat.<you>.workers.dev */
export const CHAT_URL = process.env.EXPO_PUBLIC_CHAT_URL?.replace(/\/$/, "") ?? "";
export const FREE_PER_DAY = 3;
const KEY = "kissmet.chat.used.v1";

const todayKey = () => new Date().toISOString().slice(0, 10);

export async function usedToday(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const v = raw ? (JSON.parse(raw) as { day: string; n: number }) : null;
    return v && v.day === todayKey() ? v.n : 0;
  } catch {
    return 0;
  }
}

async function markUsed() {
  const n = (await usedToday()) + 1;
  await AsyncStorage.setItem(KEY, JSON.stringify({ day: todayKey(), n })).catch(() => {});
}

export class ChatError extends Error {}

/** The server is up but its Claude key hasn't been added yet. */
const keyMissing = (res: Response, error?: string) => res.status === 500 && /API key/i.test(error ?? "");

export async function askServer(a: Person, b: Person, question: string, history: { q: string; a: string }[], tz: string): Promise<Answer> {
  if (!CHAT_URL) throw new ChatError("Typed questions aren't switched on yet. Tap a question below.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(`${CHAT_URL}/ask`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ a, b, question, history: history.slice(-3), tz }),
      signal: controller.signal,
    });
    const body = (await res.json().catch(() => ({}))) as { answer?: Answer; error?: string };
    if (keyMissing(res, body.error)) throw new ChatError("Typed questions are coming soon. Tap a question below, those always work.");
    if (!res.ok || !body.answer) throw new ChatError(body.error ?? "The reader is unavailable right now.");
    await markUsed();
    return body.answer;
  } catch (e) {
    if (e instanceof ChatError) throw e;
    throw new ChatError("Couldn't reach the reader. Check your connection.");
  } finally {
    clearTimeout(timer);
  }
}

/** Sends one photo to be read. Counts as one of the day's free questions. */
async function readPhoto<T>(path: "/palm" | "/face", name: string, imageBase64: string, check: (x: unknown) => x is T): Promise<T> {
  if (!CHAT_URL) throw new ChatError("Photo readings switch on once the chat server is set up.");
  if ((await usedToday()) >= FREE_PER_DAY) throw new ChatError(`You've used today's ${FREE_PER_DAY} free readings. The guided reading is always free.`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(`${CHAT_URL}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, image: imageBase64, mediaType: "image/jpeg" }),
      signal: controller.signal,
    });
    const body = (await res.json().catch(() => ({}))) as { reading?: unknown; error?: string };
    if (keyMissing(res, body.error)) throw new ChatError("Photo readings are coming soon. The guided reading works now and is always free.");
    if (!res.ok || !check(body.reading)) throw new ChatError(body.error ?? "The reader is unavailable right now.");
    await markUsed();
    return body.reading;
  } catch (e) {
    if (e instanceof ChatError) throw e;
    throw new ChatError("Couldn't reach the reader. Check your connection.");
  } finally {
    clearTimeout(timer);
  }
}

export const readPalmPhoto = (name: string, imageBase64: string): Promise<PalmReading> => readPhoto("/palm", name, imageBase64, isPalmReading);
export const readFacePhoto = (name: string, imageBase64: string): Promise<FaceReading> => readPhoto("/face", name, imageBase64, isFaceReading);
