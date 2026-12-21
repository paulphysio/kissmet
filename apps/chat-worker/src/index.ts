// Kissmet chat server (Cloudflare Worker).
// The app sends both people's birth details and a question; the server
// recomputes the match with the engine (so nobody can feed it made-up facts),
// then asks Claude Haiku for a short answer. The API key never leaves here.
// POST /palm reads one palm photo, POST /face one selfie. Photos are passed
// straight to Claude and never stored or logged here.
import Anthropic from "@anthropic-ai/sdk";
import { compatibility, dailyFacts, digest } from "@kissmet/engine";
import { answerQuestion, MAX_PALM_BASE64, MAX_QUESTION_CHARS, NotAFace, NotAPalm, readFace, readPalm, WriterRefusal } from "@kissmet/writer";
import { z } from "zod";
import { CheckBody, checkout, prices, CheckoutBody, payEnabled, renew, verify, VerifyBody, type PayEnv } from "./pay";
import { Directory, MeetRequest } from "./meet";
import { Room, RoomRequest } from "./rooms";
import { PushRequest, Pushes, type PushEnv } from "./push";
import { vapidPublic, type VapidJwk } from "./webpush";

export { Directory, Pushes, Room };

interface Env extends PayEnv, PushEnv {
  ANTHROPIC_API_KEY: string;
  PER_IP?: { limit(opts: { key: string }): Promise<{ success: boolean }> };
  ROOM_IP?: { limit(opts: { key: string }): Promise<{ success: boolean }> };
  ROOMS?: { idFromName(name: string): unknown; get(id: unknown): { fetch(req: Request): Promise<Response> } };
  MEET?: { idFromName(name: string): unknown; get(id: unknown): { fetch(req: Request): Promise<Response> } };
  PUSH?: { idFromName(name: string): unknown; get(id: unknown): { fetch(req: Request): Promise<Response> } };
}

const tzOk = (tz: string) => {
  try { new Intl.DateTimeFormat("en-CA", { timeZone: tz }); return true; } catch { return false; }
};
const Tz = z.string().max(64).refine(tzOk, "Unknown time zone");

const Person = z.object({
  name: z.string().trim().min(1).max(20),
  birth: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    tz: Tz,
    lat: z.number().min(-90).max(90).optional(),
    lon: z.number().min(-180).max(180).optional(),
  }),
  bloodGroup: z.enum(["A", "B", "AB", "O"]).optional(),
});

const Body = z.object({
  a: Person,
  b: Person,
  question: z.string().trim().min(1).max(MAX_QUESTION_CHARS),
  history: z.array(z.object({ q: z.string().max(MAX_QUESTION_CHARS), a: z.string().max(600) })).max(3).default([]),
  tz: Tz,
});

const ImageBody = z.object({
  name: z.string().trim().min(1).max(20),
  image: z.string().min(100).max(MAX_PALM_BASE64).regex(/^[A-Za-z0-9+/=]+$/),
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

// The app runs on kissmet.expo.app (phones don't need CORS). No cookies are used.
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-max-age": "86400",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...CORS } });

const RoomBody = z.object({ room: z.string().regex(/^[0-9a-f]{32}$/) }).passthrough();

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (req.method === "GET" && url.pathname === "/") return json({
      ok: true, service: "kissmet-chat", rooms: Boolean(env.ROOMS), meet: Boolean(env.MEET && env.ROOMS), ask: Boolean(env.ANTHROPIC_API_KEY),
      pay: payEnabled(env) ? await prices(env) : null, push: Boolean(env.PUSH && env.VAPID_JWK),
    });
    if (req.method === "GET" && url.pathname === "/push/key") {
      if (!env.PUSH || !env.VAPID_JWK) return json({ error: "Notifications aren't switched on on this server." }, 503);
      return json({ key: vapidPublic(JSON.parse(env.VAPID_JWK) as VapidJwk) });
    }
    if (req.method === "POST" && url.pathname === "/push") return push(req, env);
    if (req.method === "POST" && url.pathname === "/room") return room(req, env);
    if (req.method === "POST" && url.pathname === "/meet") return meet(req, env);
    if (req.method === "POST" && url.pathname.startsWith("/pay/")) return pay(req, env, url.pathname);
    const route = req.method === "POST" && ["/ask", "/palm", "/face"].includes(url.pathname) ? url.pathname : null;
    if (!route) return json({ error: "Not found" }, 404);
    if (!env.ANTHROPIC_API_KEY) return json({ error: "Server is missing its API key" }, 500);

    const ip = req.headers.get("cf-connecting-ip") ?? "unknown";
    if (env.PER_IP && !(await env.PER_IP.limit({ key: ip })).success) {
      return json({ error: "Too many questions. Try again in a minute." }, 429);
    }

    if (route === "/palm" || route === "/face") return image(req, env, route);

    if (Number(req.headers.get("content-length") ?? 0) > 8000) return json({ error: "Request too large" }, 413);
    let body: z.infer<typeof Body>;
    try {
      body = Body.parse(await req.json());
    } catch {
      return json({ error: "Bad request" }, 400);
    }

    try {
      const c = compatibility(body.a, body.b);
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: body.tz }).format(new Date());
      const facts = dailyFacts(c.B.chart, today, body.tz);
      const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
      const answer = await answerQuestion(digest(c), facts, body.question, body.history, { client });
      return json({ answer });
    } catch (e) {
      if (e instanceof WriterRefusal) return json({ error: "I can't answer that one. Try asking it another way." }, 422);
      if (e instanceof Anthropic.APIError) {
        console.error("anthropic", e.status, e.message);
        return json({ error: e.status === 429 ? "Busy right now. Try again shortly." : "The reader is unavailable right now." }, 503);
      }
      console.error("ask failed", e);
      return json({ error: "Something went wrong." }, 500);
    }
  },

  /** Every 15 minutes: send the daily notifications that are due. */
  async scheduled(_event: unknown, env: Env): Promise<void> {
    if (!env.PUSH || !env.VAPID_JWK) return;
    const stub = env.PUSH.get(env.PUSH.idFromName("main"));
    const res = await stub.fetch(new Request("https://push/tick", { method: "POST" }));
    const r = (await res.json().catch(() => null)) as { sent: number; removed: number; failed: number } | null;
    if (r && (r.sent || r.failed || r.removed)) console.log("push tick", JSON.stringify(r));
  },
};

async function push(req: Request, env: Env): Promise<Response> {
  if (!env.PUSH || !env.VAPID_JWK) return json({ error: "Notifications aren't switched on on this server." }, 503);
  const ip = req.headers.get("cf-connecting-ip") ?? "unknown";
  if (env.ROOM_IP && !(await env.ROOM_IP.limit({ key: ip })).success) return json({ error: "Slow down a little." }, 429);
  if (Number(req.headers.get("content-length") ?? 0) > 12000) return json({ error: "Too large." }, 413);
  let raw: unknown;
  try {
    raw = await req.json();
    const r = PushRequest.parse(raw);
    if (r.op === "save") new Intl.DateTimeFormat("en-CA", { timeZone: r.tz });
  } catch { return json({ error: "Bad request" }, 400); }
  const stub = env.PUSH.get(env.PUSH.idFromName("main"));
  const res = await stub.fetch(new Request("https://push/", { method: "POST", body: JSON.stringify(raw) }));
  return new Response(res.body, { status: res.status, headers: { "content-type": "application/json", ...CORS } });
}

async function image(req: Request, env: Env, route: "/palm" | "/face"): Promise<Response> {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_PALM_BASE64 + 2000) return json({ error: "That photo is too large." }, 413);
  let body: z.infer<typeof ImageBody>;
  try {
    body = ImageBody.parse(await req.json());
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  try {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    const reading = route === "/palm"
      ? await readPalm(body.image, body.mediaType, body.name, { client })
      : await readFace(body.image, body.mediaType, body.name, { client });
    return json({ reading });
  } catch (e) {
    if (e instanceof NotAPalm) return json({ error: "That doesn't look like a clear open palm. Try again in good light, palm flat and filling the frame." }, 422);
    if (e instanceof NotAFace) return json({ error: "I need one clear face looking at the camera, in good light. Only selfies of yourself." }, 422);
    if (e instanceof WriterRefusal) return json({ error: "I can't read that photo. Try another one." }, 422);
    if (e instanceof Anthropic.APIError) {
      console.error("anthropic", e.status, e.message);
      return json({ error: e.status === 429 ? "Busy right now. Try again shortly." : "The reader is unavailable right now." }, 503);
    }
    console.error(route, "failed", e instanceof Error ? e.message : "unknown");
    return json({ error: "Something went wrong." }, 500);
  }
}

async function room(req: Request, env: Env): Promise<Response> {
  if (!env.ROOMS) return json({ error: "Chats aren't switched on on this server." }, 503);
  const ip = req.headers.get("cf-connecting-ip") ?? "unknown";
  if (env.ROOM_IP && !(await env.ROOM_IP.limit({ key: ip })).success) return json({ error: "Slow down a little." }, 429);
  if (Number(req.headers.get("content-length") ?? 0) > 4000) return json({ error: "Message too long." }, 413);
  let raw: unknown;
  let roomId: string;
  try {
    raw = await req.json();
    roomId = RoomBody.parse(raw).room;
    RoomRequest.parse(raw);
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const stub = env.ROOMS.get(env.ROOMS.idFromName(roomId));
  const res = await stub.fetch(new Request("https://room/", { method: "POST", body: JSON.stringify(raw) }));
  return new Response(res.body, { status: res.status, headers: { "content-type": "application/json", ...CORS } });
}

async function pay(req: Request, env: Env, path: string): Promise<Response> {
  if (!payEnabled(env)) return json({ error: "Payments aren't switched on yet." }, 503);
  const ip = req.headers.get("cf-connecting-ip") ?? "unknown";
  if (env.ROOM_IP && !(await env.ROOM_IP.limit({ key: ip })).success) return json({ error: "Slow down a little." }, 429);
  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  try {
    if (path === "/pay/checkout") {
      const b = CheckoutBody.safeParse(raw);
      if (!b.success) return json({ error: "Bad request" }, 400);
      return json(await checkout(env, b.data));
    }
    if (path === "/pay/verify") {
      const b = VerifyBody.safeParse(raw);
      if (!b.success) return json({ error: "Bad request" }, 400);
      const r = await verify(env, b.data.session);
      return r ? json({ pass: r.pass, plan: r.p.plan, pair: r.p.pair, exp: r.p.exp }) : json({ error: "That payment didn't go through." }, 402);
    }
    if (path === "/pay/check") {
      const b = CheckBody.safeParse(raw);
      if (!b.success) return json({ error: "Bad request" }, 400);
      const r = await renew(env, b.data.pass);
      return r ? json({ pass: r.pass, plan: r.p.plan, pair: r.p.pair, exp: r.p.exp }) : json({ error: "Premium has ended." }, 402);
    }
  } catch (e) {
    console.error("pay", path, e instanceof Error ? e.message : "unknown");
    return json({ error: "Payments are unavailable right now." }, 503);
  }
  return json({ error: "Not found" }, 404);
}

async function meet(req: Request, env: Env): Promise<Response> {
  if (!env.MEET) return json({ error: "Meet isn't switched on on this server." }, 503);
  const ip = req.headers.get("cf-connecting-ip") ?? "unknown";
  if (env.ROOM_IP && !(await env.ROOM_IP.limit({ key: ip })).success) return json({ error: "Slow down a little." }, 429);
  if (Number(req.headers.get("content-length") ?? 0) > 4000) return json({ error: "Too large." }, 413);
  let raw: unknown;
  try { raw = await req.json(); MeetRequest.parse(raw); } catch { return json({ error: "Bad request" }, 400); }
  const stub = env.MEET.get(env.MEET.idFromName("main"));
  const res = await stub.fetch(new Request("https://meet/", { method: "POST", body: JSON.stringify(raw) }));
  return new Response(res.body, { status: res.status, headers: { "content-type": "application/json", ...CORS } });
}
