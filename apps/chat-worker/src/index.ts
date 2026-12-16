// Kissmet chat server (Cloudflare Worker).
// The app sends both people's birth details and a question; the server
// recomputes the match with the engine (so nobody can feed it made-up facts),
// then asks Claude Haiku for a short answer. The API key never leaves here.
import Anthropic from "@anthropic-ai/sdk";
import { compatibility, dailyFacts, digest } from "@kissmet/engine";
import { answerQuestion, MAX_QUESTION_CHARS, WriterRefusal } from "@kissmet/writer";
import { z } from "zod";

interface Env {
  ANTHROPIC_API_KEY: string;
  PER_IP?: { limit(opts: { key: string }): Promise<{ success: boolean }> };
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

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === "GET" && url.pathname === "/") return json({ ok: true, service: "kissmet-chat" });
    if (req.method !== "POST" || url.pathname !== "/ask") return json({ error: "Not found" }, 404);
    if (!env.ANTHROPIC_API_KEY) return json({ error: "Server is missing its API key" }, 500);

    const ip = req.headers.get("cf-connecting-ip") ?? "unknown";
    if (env.PER_IP && !(await env.PER_IP.limit({ key: ip })).success) {
      return json({ error: "Too many questions. Try again in a minute." }, 429);
    }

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
};
