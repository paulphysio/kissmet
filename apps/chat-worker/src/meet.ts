// Meet: find new people by compatibility. Opt-in, adults only.
//  - Your birth details are stored here only so the server can score matches;
//    other people never see them, only your codename, age, city, sun sign,
//    short bio and the score. "Leave Meet" deletes all of it.
//  - Saying hi sends a private-chat invite (made on your phone, see rooms.ts);
//    the other person accepts or declines. No one can message you first.
//  - Block hides two people from each other for good. Three separate reports
//    hide a profile until someone reviews it.
// One Durable Object holds the whole directory. Fine for thousands of people.
import { compatibility, signOf, buildChart, resolveBirth } from "@kissmet/engine";
import { z } from "zod";
import { sha256 } from "./rooms";

const Gender = z.enum(["woman", "man", "nonbinary"]);
const Hex = z.string().regex(/^[0-9a-f]{32,64}$/);
const Id = z.string().regex(/^[0-9a-f]{16}$/);
const Birth = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  tz: z.string().max(64),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
export const MeetRequest = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("join"), token: Hex, name: z.string().trim().min(1).max(20), bio: z.string().trim().max(140).default(""),
    gender: Gender, seeking: z.array(Gender).min(1).max(3), city: z.string().trim().max(60), birth: Birth,
  }),
  z.object({ op: z.literal("me"), token: Hex }),
  z.object({ op: z.literal("browse"), token: Hex }),
  z.object({ op: z.literal("hi"), token: Hex, to: Id, room: z.string().regex(/^[0-9a-f]{32}$/), invite: Hex }),
  z.object({ op: z.literal("inbox"), token: Hex }),
  z.object({ op: z.literal("answer"), token: Hex, from: Id, accept: z.boolean() }),
  z.object({ op: z.literal("block"), token: Hex, who: Id }),
  z.object({ op: z.literal("report"), token: Hex, who: Id, reason: z.enum(["fake", "rude", "underage", "spam", "other"]) }),
  z.object({ op: z.literal("leave"), token: Hex }),
]);
export type MeetRequest = z.infer<typeof MeetRequest>;
type Gender = z.infer<typeof Gender>;

interface Hello { from: string; room: string; invite: string; at: number }
interface Profile {
  id: string; tokenHash: string; name: string; bio: string; gender: Gender; seeking: Gender[];
  city: string; birth: z.infer<typeof Birth>; sun: string; joined: number; seen: number;
  blocked: string[]; reportedBy: string[]; hidden: boolean;
  inbox: Hello[]; sentToday: { day: string; n: number }; sent: string[];
}

export const MIN_AGE = 18;
export const HELLOS_PER_DAY = 20;
export const HIDE_AFTER_REPORTS = 3;
const PAGE = 30;
// Scoring one pair takes about 1 ms. Cloudflare's free plan allows 10 ms of CPU
// per request, so each request scores only a few new pairs; the app asks again
// ("more") until the list is full. Scores are cached, so this only happens once.
const NEW_SCORES_PER_BROWSE = 5;
const NEW_SCORES_PER_INBOX = 3;
const ACTIVE_MS = 60 * 24 * 3600 * 1000;

export function ageOn(date: string, now = new Date()): number {
  const [y, m, d] = date.split("-").map(Number);
  return now.getUTCFullYear() - y - (now.getUTCMonth() + 1 < m || (now.getUTCMonth() + 1 === m && now.getUTCDate() < d) ? 1 : 0);
}
const today = () => new Date().toISOString().slice(0, 10);
const randomHex = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
const person = (p: Profile) => ({ name: p.name, birth: { ...p.birth } });
/** Each wants the other's gender. */
export const wantsEachOther = (a: Pick<Profile, "gender" | "seeking">, b: Pick<Profile, "gender" | "seeking">) =>
  a.seeking.includes(b.gender) && b.seeking.includes(a.gender);

/** What other people see. Never the birth details. */
export const card = (p: Profile, score?: number) => ({
  id: p.id, name: p.name, age: ageOn(p.birth.date), city: p.city, sun: p.sun, bio: p.bio, score,
});

interface Storage {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<boolean>;
  list<T>(opts: { prefix: string }): Promise<Map<string, T>>;
}
interface DOState { storage: Storage; blockConcurrencyWhile<T>(f: () => Promise<T>): Promise<T> }

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export class Directory {
  constructor(private state: DOState) {}

  async fetch(req: Request): Promise<Response> {
    const r = MeetRequest.parse(await req.json());
    return this.state.blockConcurrencyWhile(() => this.handle(r));
  }

  private get = (id: string) => this.state.storage.get<Profile>(`p:${id}`);
  private put = (p: Profile) => this.state.storage.put(`p:${p.id}`, p);

  private async handle(r: MeetRequest): Promise<Response> {
    const tokenHash = await sha256(r.token);
    const myId = await this.state.storage.get<string>(`t:${tokenHash}`);
    const me = myId ? await this.get(myId) : undefined;

    if (r.op === "join") {
      if (ageOn(r.birth.date) < MIN_AGE) return reply({ error: "Meet is only for people 18 or over." }, 403);
      let sun: string;
      try { sun = signOf(buildChart(resolveBirth(r.birth)).lon.Sun ?? 0); } catch { return reply({ error: "Check your birth details." }, 400); }
      const birth = { ...r.birth, lat: Math.round(r.birth.lat * 10) / 10, lon: Math.round(r.birth.lon * 10) / 10 };
      const p: Profile = me
        ? { ...me, name: r.name, bio: r.bio, gender: r.gender, seeking: r.seeking, city: r.city, birth, sun, seen: Date.now() }
        : { id: randomHex(8), tokenHash, name: r.name, bio: r.bio, gender: r.gender, seeking: r.seeking, city: r.city, birth, sun,
          joined: Date.now(), seen: Date.now(), blocked: [], reportedBy: [], hidden: false, inbox: [], sentToday: { day: today(), n: 0 }, sent: [] };
      if (me && me.birth.date !== birth.date) await this.forgetScores(p.id);
      await this.put(p);
      await this.state.storage.put(`t:${tokenHash}`, p.id);
      return reply({ me: { ...card(p), gender: p.gender, seeking: p.seeking } });
    }

    if (!me) return reply({ error: "You haven't joined Meet." }, 404);
    me.seen = Date.now();

    switch (r.op) {
      case "me":
        await this.put(me);
        return reply({ me: { ...card(me), gender: me.gender, seeking: me.seeking, hidden: me.hidden }, inbox: me.inbox.length });

      case "browse": {
        const all = [...(await this.state.storage.list<Profile>({ prefix: "p:" })).values()];
        const others = all.filter((o) => o.id !== me.id && !o.hidden && Date.now() - o.seen < ACTIVE_MS
          && wantsEachOther(me, o) && !me.blocked.includes(o.id) && !o.blocked.includes(me.id));
        let fresh = 0;
        const scored: { o: Profile; score: number }[] = [];
        for (const o of others) {
          const key = `s:${[me.id, o.id].sort().join(":")}`;
          let s = await this.state.storage.get<number>(key);
          if (s === undefined && fresh < NEW_SCORES_PER_BROWSE) {
            try { s = compatibility(person(me), person(o)).overall; } catch { s = 0; }
            await this.state.storage.put(key, s);
            fresh++;
          }
          if (s !== undefined) scored.push({ o, score: s });
        }
        scored.sort((a, b) => b.score - a.score);
        await this.put(me);
        return reply({
          people: scored.slice(0, PAGE).map(({ o, score }) => ({ ...card(o, score), said: me.sent.includes(o.id) })),
          more: others.length > scored.length,
        });
      }

      case "hi": {
        const to = await this.get(r.to);
        if (!to || to.hidden || to.blocked.includes(me.id) || me.blocked.includes(to.id) || !wantsEachOther(me, to)) return reply({ error: "They're not available." }, 404);
        if (me.sent.includes(to.id) || to.inbox.some((h) => h.from === me.id)) return reply({ ok: true, already: true });
        if (me.sentToday.day !== today()) me.sentToday = { day: today(), n: 0 };
        if (me.sentToday.n >= HELLOS_PER_DAY) return reply({ error: `That's ${HELLOS_PER_DAY} hellos today. Try again tomorrow.` }, 429);
        me.sentToday.n++;
        me.sent = [...me.sent, to.id].slice(-500);
        to.inbox = [...to.inbox, { from: me.id, room: r.room, invite: r.invite, at: Date.now() }].slice(-100);
        await this.put(me); await this.put(to);
        return reply({ ok: true });
      }

      case "inbox": {
        const items = [];
        let fresh = 0;
        for (const h of me.inbox) {
          const from = await this.get(h.from);
          if (from && !from.hidden && !me.blocked.includes(from.id)) {
            let s = await this.state.storage.get<number>(`s:${[me.id, from.id].sort().join(":")}`);
            if (s === undefined && fresh < NEW_SCORES_PER_INBOX) {
              try { s = compatibility(person(me), person(from)).overall; } catch { s = 0; }
              await this.state.storage.put(`s:${[me.id, from.id].sort().join(":")}`, s);
              fresh++;
            }
            items.push({ ...card(from, s), at: h.at });
          }
        }
        await this.put(me);
        return reply({ hellos: items });
      }

      case "answer": {
        const h = me.inbox.find((x) => x.from === r.from);
        if (!h) return reply({ error: "That hello has gone." }, 404);
        me.inbox = me.inbox.filter((x) => x !== h);
        await this.put(me);
        return reply(r.accept ? { room: h.room, invite: h.invite } : { ok: true });
      }

      case "block":
      case "report": {
        const who = await this.get(r.who);
        if (!me.blocked.includes(r.who)) me.blocked = [...me.blocked, r.who];
        me.inbox = me.inbox.filter((x) => x.from !== r.who);
        if (who) {
          who.inbox = who.inbox.filter((x) => x.from !== me.id);
          if (r.op === "report" && !who.reportedBy.includes(me.id)) {
            who.reportedBy = [...who.reportedBy, me.id];
            // An underage report hides at once; anything else after three people report.
            if (r.reason === "underage" || who.reportedBy.length >= HIDE_AFTER_REPORTS) who.hidden = true;
            await this.state.storage.put(`r:${who.id}:${me.id}`, { reason: r.reason, at: Date.now() });
          }
          await this.put(who);
        }
        await this.put(me);
        return reply({ ok: true });
      }

      case "leave":
        await this.state.storage.delete(`p:${me.id}`);
        await this.state.storage.delete(`t:${tokenHash}`);
        await this.forgetScores(me.id);
        return reply({ deleted: true });
    }
  }

  private async forgetScores(id: string) {
    for (const k of (await this.state.storage.list<number>({ prefix: "s:" })).keys()) if (k.includes(id)) await this.state.storage.delete(k);
  }
}
