// Private rooms for two people who both use Kissmet.
//  - One person makes a room and gets an invite link; the other joins with it.
//    The invite works once, and a room never holds more than two people.
//  - Each person gets a random token; only its SHA-256 hash is stored.
//  - Messages delete themselves after 24 hours. Either person can delete the
//    whole room at any time, for both of them.
//  - The room stores codenames, two yes/no answers (18 or over, intimacy
//    opt-in) and messages. No birth details, no names, no phone numbers.
// One Durable Object per room, so the two people always see the same state.
import { z } from "zod";

export const MESSAGE_TTL_MS = 24 * 3600 * 1000;
export const ROOM_IDLE_MS = 30 * 24 * 3600 * 1000;
const MAX_MESSAGES = 300;
const MAX_TEXT = 1000;

interface Member { tokenHash: string; name: string; adult: boolean; optIn: boolean; seen: number }
interface Message { id: string; from: 0 | 1; text: string; at: number }
interface Meta { inviteHash: string | null; members: Member[]; created: number; touched: number }

// The bits of the Durable Object runtime this file uses.
interface Storage {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  deleteAll(): Promise<void>;
  setAlarm(at: number): Promise<void>;
}
interface DOState { storage: Storage; blockConcurrencyWhile<T>(f: () => Promise<T>): Promise<T> }

const enc = new TextEncoder();
export async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export function randomId(bytes = 16): string {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const Name = z.string().trim().min(1).max(20);
const Hex = z.string().regex(/^[0-9a-f]{32,64}$/);
export const RoomRequest = z.discriminatedUnion("op", [
  z.object({ op: z.literal("create"), invite: Hex, token: Hex, name: Name, adult: z.boolean(), optIn: z.boolean() }),
  z.object({ op: z.literal("join"), invite: Hex, token: Hex, name: Name, adult: z.boolean(), optIn: z.boolean() }),
  z.object({ op: z.literal("state"), token: Hex, since: z.number().int().min(0).default(0) }),
  z.object({ op: z.literal("send"), token: Hex, text: z.string().trim().min(1).max(MAX_TEXT) }),
  z.object({ op: z.literal("prefs"), token: Hex, adult: z.boolean().optional(), optIn: z.boolean().optional() }),
  z.object({ op: z.literal("leave"), token: Hex }),
]);
export type RoomRequest = z.infer<typeof RoomRequest>;

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export class Room {
  constructor(private state: DOState) {}

  private async load() {
    const meta = await this.state.storage.get<Meta>("meta");
    const msgs = (await this.state.storage.get<Message[]>("msgs")) ?? [];
    return { meta, msgs: msgs.filter((m) => Date.now() - m.at < MESSAGE_TTL_MS) };
  }

  private async save(meta: Meta, msgs: Message[]) {
    meta.touched = Date.now();
    await this.state.storage.put("meta", meta);
    await this.state.storage.put("msgs", msgs.slice(-MAX_MESSAGES));
    // Wake up when the oldest message expires, or to clear an idle room.
    const next = msgs.length ? msgs[0].at + MESSAGE_TTL_MS : meta.touched + ROOM_IDLE_MS;
    await this.state.storage.setAlarm(next);
  }

  async alarm() {
    const { meta, msgs } = await this.load();
    if (!meta || Date.now() - meta.touched > ROOM_IDLE_MS) { await this.state.storage.deleteAll(); return; }
    await this.state.storage.put("msgs", msgs);
    await this.state.storage.setAlarm(msgs.length ? msgs[0].at + MESSAGE_TTL_MS : meta.touched + ROOM_IDLE_MS);
  }

  async fetch(req: Request): Promise<Response> {
    const r = RoomRequest.parse(await req.json());
    return this.state.blockConcurrencyWhile(() => this.handle(r));
  }

  private async handle(r: RoomRequest): Promise<Response> {
    const { meta, msgs } = await this.load();
    const tokenHash = await sha256(r.token);

    if (r.op === "create") {
      if (meta) return reply({ error: "That room already exists." }, 409);
      const m: Meta = {
        inviteHash: await sha256(r.invite),
        members: [{ tokenHash, name: r.name, adult: r.adult, optIn: r.adult && r.optIn, seen: Date.now() }],
        created: Date.now(), touched: Date.now(),
      };
      await this.save(m, []);
      return reply(view(m, 0, [], 0));
    }

    if (!meta) return reply({ error: "This chat has been deleted." }, 410);

    if (r.op === "join") {
      if (meta.members.some((x) => x.tokenHash === tokenHash)) return reply(view(meta, meta.members.findIndex((x) => x.tokenHash === tokenHash), msgs, 0));
      if (!meta.inviteHash || meta.inviteHash !== (await sha256(r.invite)) || meta.members.length >= 2) {
        return reply({ error: "This invite has already been used, or it isn't valid." }, 403);
      }
      meta.members.push({ tokenHash, name: r.name, adult: r.adult, optIn: r.adult && r.optIn, seen: Date.now() });
      meta.inviteHash = null; // single use
      await this.save(meta, msgs);
      return reply(view(meta, 1, msgs, 0));
    }

    const me = meta.members.findIndex((x) => x.tokenHash === tokenHash);
    if (me < 0) return reply({ error: "You're not in this chat." }, 403);

    if (r.op === "leave") {
      await this.state.storage.deleteAll();
      return reply({ deleted: true });
    }
    if (r.op === "prefs") {
      const m = meta.members[me];
      if (r.adult !== undefined) m.adult = r.adult;
      if (r.optIn !== undefined) m.optIn = r.optIn;
      if (!m.adult) m.optIn = false;
    }
    if (r.op === "send") {
      if (meta.members.length < 2) return reply({ error: "They haven't joined yet." }, 409);
      msgs.push({ id: randomId(8), from: me as 0 | 1, text: r.text, at: Date.now() });
    }
    meta.members[me].seen = Date.now();
    await this.save(meta, msgs);
    return reply(view(meta, me, msgs, r.op === "state" ? r.since : 0));
  }
}

/** What one person sees: never the other's token, and messages as "me" or "them". */
export function view(meta: Meta, me: number, msgs: Message[], since: number) {
  const them = meta.members[1 - me];
  const both = meta.members.length === 2 && meta.members.every((x) => x.adult && x.optIn);
  return {
    me: { name: meta.members[me].name, adult: meta.members[me].adult, optIn: meta.members[me].optIn },
    them: them ? { name: them.name, joined: true, seen: them.seen } : { joined: false },
    // Only whether both said yes; the other person's two answers are never sent.
    intimacy: both,
    messages: msgs.filter((m) => m.at > since).map((m) => ({ id: m.id, mine: m.from === me, text: m.text, at: m.at })),
    expiresAfterMs: MESSAGE_TTL_MS,
  };
}
