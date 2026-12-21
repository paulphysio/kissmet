// Daily notifications for the web app (iPhone home-screen app, Android browsers).
//  - The phone works out the next two weeks of fortune-cookie messages itself and
//    sends only the finished text, its time zone and the hour it wants them.
//    No names, no birth details.
//  - A cron trigger runs every 15 minutes; each subscription gets that day's
//    message once, at its hour. Push services that say the subscription is gone
//    (404/410) make us delete it. Turning notifications off deletes it too.
// One Durable Object holds every subscription.
import { z } from "zod";
import { sha256 } from "./rooms";
import { sendPush, type VapidJwk } from "./webpush";

export const SUBJECT = "https://kissmet.expo.app";
/** Where browsers' push services live. Anything else is refused. */
const PUSH_HOSTS = [".push.apple.com", "fcm.googleapis.com", ".push.services.mozilla.com", "push.services.mozilla.com", ".notify.windows.com"];
const MAX_SENDS_PER_TICK = 40; // under the free plan's 50 outgoing requests per invocation
const LATE_HOURS = 2; // a missed tick still sends up to 2 hours late, never in the middle of the night
const STALE_MS = 30 * 24 * 3600 * 1000;

const B64 = z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/);
const Day = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), title: z.string().trim().min(1).max(80), body: z.string().trim().min(1).max(300) });

export const PushRequest = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("save"),
    sub: z.object({ endpoint: z.string().url().max(800), keys: z.object({ p256dh: B64.min(80).max(100), auth: B64.min(16).max(30) }) }),
    tz: z.string().max(64),
    hour: z.number().int().min(0).max(23),
    days: z.array(Day).max(16),
  }),
  z.object({ op: z.literal("remove"), endpoint: z.string().url().max(800) }),
]);
export type PushRequest = z.infer<typeof PushRequest>;

export function pushHostOk(endpoint: string, testHosts: string[] = []): boolean {
  try {
    const u = new URL(endpoint);
    if (testHosts.includes(u.hostname)) return true;
    return u.protocol === "https:" && PUSH_HOSTS.some((h) => (h.startsWith(".") ? u.hostname.endsWith(h) : u.hostname === h));
  } catch { return false; }
}

interface Saved {
  sub: { endpoint: string; keys: { p256dh: string; auth: string } };
  tz: string; hour: number; days: z.infer<typeof Day>[];
  last?: string; at: number;
}

/** Local date and hour in a time zone. */
export function localNow(tz: string, now = new Date()): { date: string; hour: number } {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
    .formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

/** Whether this subscription is due now, and what to send. */
export function due(s: Pick<Saved, "tz" | "hour" | "days" | "last">, now = new Date()): { date: string; title: string; body: string } | null {
  const { date, hour } = localNow(s.tz, now);
  if (s.last === date || hour < s.hour || hour > s.hour + LATE_HOURS) return null;
  const d = s.days.find((x) => x.date === date);
  return d ? { date, title: d.title, body: d.body } : { date, title: "Your fortune cookie is ready 🥠", body: "Open Kissmet to crack it." };
}

interface Storage {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<boolean>;
  list<T>(opts: { prefix: string }): Promise<Map<string, T>>;
}
interface DOState { storage: Storage; blockConcurrencyWhile<T>(f: () => Promise<T>): Promise<T> }
export interface PushEnv { VAPID_JWK?: string; PUSH_TEST_HOSTS?: string }

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export class Pushes {
  constructor(private state: DOState, private env: PushEnv) {}

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/tick") return reply(await this.tick());
    const r = PushRequest.parse(await req.json());
    const testHosts = (this.env.PUSH_TEST_HOSTS ?? "").split(",").filter(Boolean);
    if (r.op === "remove") {
      await this.state.storage.delete(`s:${await sha256(r.endpoint)}`);
      return reply({ ok: true });
    }
    if (!pushHostOk(r.sub.endpoint, testHosts)) return reply({ error: "Unknown push service." }, 400);
    const key = `s:${await sha256(r.sub.endpoint)}`;
    const old = await this.state.storage.get<Saved>(key);
    // Keep "already sent today" so re-opening the app doesn't send a second one.
    await this.state.storage.put(key, { sub: r.sub, tz: r.tz, hour: r.hour, days: r.days, last: old?.last, at: Date.now() } satisfies Saved);
    return reply({ ok: true });
  }

  /** Sends whatever is due. Called by the cron trigger. */
  async tick(now = new Date()): Promise<{ sent: number; removed: number; failed: number }> {
    const out = { sent: 0, removed: 0, failed: 0 };
    if (!this.env.VAPID_JWK) return out;
    const vapid = JSON.parse(this.env.VAPID_JWK) as VapidJwk;
    const all = await this.state.storage.list<Saved>({ prefix: "s:" });
    for (const [key, s] of all) {
      if (now.getTime() - s.at > STALE_MS) { await this.state.storage.delete(key); out.removed++; continue; }
      const msg = due(s, now);
      if (!msg) continue;
      if (out.sent + out.failed >= MAX_SENDS_PER_TICK) break; // the rest go on the next tick
      let status = 0;
      try { status = await sendPush(s.sub, { title: msg.title, body: msg.body, url: "/today" }, vapid, SUBJECT); } catch { status = 0; }
      if (status === 404 || status === 410) { await this.state.storage.delete(key); out.removed++; }
      else if (status >= 200 && status < 300) { await this.state.storage.put(key, { ...s, last: msg.date }); out.sent++; }
      else { out.failed++; console.error("push failed", status, new URL(s.sub.endpoint).hostname); }
    }
    return out;
  }
}
