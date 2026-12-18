// Payments on the web, through Stripe Checkout. Off until the Stripe secrets
// are set (see README). Card details never touch Kissmet: Stripe hosts the
// payment page and we only read back whether it was paid.
//
//  POST /pay/checkout { plan, pair? }  -> { url }   (redirect the browser there)
//  POST /pay/verify   { session }      -> { pass }  (a signed pass the app keeps)
//  POST /pay/check    { pass }         -> { ok, plan, exp }  (renews a subscription pass)
//
// Plans: "premium" is a monthly subscription; "report" is a one-off unlock of
// the full report and synastry for one match (identified by an opaque pair key).
import { z } from "zod";

export interface PayEnv {
  STRIPE_SECRET_KEY?: string;
  STRIPE_PRICE_PREMIUM?: string;
  STRIPE_PRICE_REPORT?: string;
  PASS_SECRET?: string;
  SITE_URL?: string;
}

export const payEnabled = (env: PayEnv) => Boolean(env.STRIPE_SECRET_KEY && env.PASS_SECRET && (env.STRIPE_PRICE_PREMIUM || env.STRIPE_PRICE_REPORT));

const Pair = z.string().regex(/^[0-9a-f]{16,64}$/);
export const CheckoutBody = z.object({ plan: z.enum(["premium", "report"]), pair: Pair.optional() })
  .refine((b) => b.plan !== "report" || b.pair, "A report needs a pair");
export const VerifyBody = z.object({ session: z.string().regex(/^cs_[A-Za-z0-9_]{10,200}$/) });
export const CheckBody = z.object({ pass: z.string().max(2000) });

export interface Pass { plan: "premium" | "report"; pair?: string; exp: number; sub?: string }

// ---- Signed passes (HMAC-SHA256) --------------------------------------------

const enc = new TextEncoder();
const b64url = (b: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  return { key, sig: await crypto.subtle.sign("HMAC", key, enc.encode(data)) };
}

export async function signPass(secret: string, p: Pass): Promise<string> {
  const body = b64url(enc.encode(JSON.stringify(p)));
  return `${body}.${b64url((await hmac(secret, body)).sig)}`;
}

export async function readPass(secret: string, pass: string): Promise<Pass | null> {
  const [body, sig] = pass.split(".");
  if (!body || !sig) return null;
  try {
    const { key } = await hmac(secret, body);
    if (!(await crypto.subtle.verify("HMAC", key, fromB64url(sig), enc.encode(body)))) return null;
    return JSON.parse(new TextDecoder().decode(fromB64url(body))) as Pass;
  } catch { return null; }
}

// ---- Stripe ------------------------------------------------------------------

type StripeFetch = (path: string, init?: { method?: string; form?: Record<string, string> }) => Promise<Record<string, unknown>>;

export function stripe(secret: string, f: typeof fetch = fetch): StripeFetch {
  return async (path, init = {}) => {
    const res = await f(`https://api.stripe.com/v1${path}`, {
      method: init.method ?? "GET",
      headers: { authorization: `Bearer ${secret}`, "content-type": "application/x-www-form-urlencoded" },
      body: init.form ? new URLSearchParams(init.form).toString() : undefined,
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) throw new Error(`stripe ${res.status}: ${(data.error as { message?: string } | undefined)?.message ?? "error"}`);
    return data;
  };
}

/** End of the current paid period for a subscription, in ms (handles old and new Stripe API shapes). */
export function periodEnd(sub: Record<string, unknown>): number {
  const top = sub.current_period_end;
  const item = ((sub.items as { data?: { current_period_end?: number }[] } | undefined)?.data ?? [])[0]?.current_period_end;
  const s = typeof top === "number" ? top : typeof item === "number" ? item : 0;
  return s * 1000;
}
const LIVE = new Set(["active", "trialing", "past_due"]);
const GRACE = 3 * 24 * 3600 * 1000;
const FOREVER = Date.UTC(2100, 0, 1);

export async function checkout(env: PayEnv, body: z.infer<typeof CheckoutBody>, s = stripe(env.STRIPE_SECRET_KEY!)) {
  const price = body.plan === "premium" ? env.STRIPE_PRICE_PREMIUM : env.STRIPE_PRICE_REPORT;
  if (!price) throw new Error("plan not on sale");
  const site = (env.SITE_URL ?? "https://kissmet.expo.app").replace(/\/$/, "");
  const form: Record<string, string> = {
    mode: body.plan === "premium" ? "subscription" : "payment",
    "line_items[0][price]": price,
    "line_items[0][quantity]": "1",
    success_url: `${site}/premium?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/premium?cancelled=1`,
    "metadata[plan]": body.plan,
    allow_promotion_codes: "true",
  };
  if (body.pair) form["metadata[pair]"] = body.pair;
  const session = await s("/checkout/sessions", { method: "POST", form });
  return { url: String(session.url) };
}

export async function verify(env: PayEnv, sessionId: string, s = stripe(env.STRIPE_SECRET_KEY!)): Promise<{ pass: string; p: Pass } | null> {
  const session = await s(`/checkout/sessions/${sessionId}?expand[]=subscription`);
  if (session.status !== "complete" || !["paid", "no_payment_required"].includes(String(session.payment_status))) return null;
  const meta = (session.metadata ?? {}) as { plan?: string; pair?: string };
  let p: Pass;
  if (meta.plan === "premium") {
    const sub = session.subscription as Record<string, unknown> | null;
    if (!sub || !LIVE.has(String(sub.status))) return null;
    p = { plan: "premium", exp: periodEnd(sub) + GRACE, sub: String(sub.id) };
  } else if (meta.plan === "report" && meta.pair) {
    p = { plan: "report", pair: meta.pair, exp: FOREVER };
  } else return null;
  return { pass: await signPass(env.PASS_SECRET!, p), p };
}

/** Re-checks a premium pass with Stripe and returns a fresh one (or null if it lapsed). */
export async function renew(env: PayEnv, pass: string, s = stripe(env.STRIPE_SECRET_KEY!)): Promise<{ pass: string; p: Pass } | null> {
  const old = await readPass(env.PASS_SECRET!, pass);
  if (!old) return null;
  if (old.plan !== "premium" || !old.sub) return old.exp > Date.now() ? { pass, p: old } : null;
  const sub = await s(`/subscriptions/${old.sub}`);
  if (!LIVE.has(String(sub.status))) return null;
  const p: Pass = { ...old, exp: periodEnd(sub) + GRACE };
  return { pass: await signPass(env.PASS_SECRET!, p), p };
}

export interface Price { amount: number; currency: string; interval?: string }
let priceCache: { at: number; prices: Record<string, Price | null> } | null = null;

/** The prices set in Stripe, for the app to show. Cached for 10 minutes. */
export async function prices(env: PayEnv, s = stripe(env.STRIPE_SECRET_KEY!)): Promise<Record<string, Price | null>> {
  if (priceCache && Date.now() - priceCache.at < 600_000) return priceCache.prices;
  const one = async (id?: string): Promise<Price | null> => {
    if (!id) return null;
    try {
      const x = await s(`/prices/${id}`);
      return { amount: Number(x.unit_amount ?? 0), currency: String(x.currency ?? "usd"), interval: (x.recurring as { interval?: string } | null)?.interval };
    } catch { return null; }
  };
  const out = { premium: await one(env.STRIPE_PRICE_PREMIUM), report: await one(env.STRIPE_PRICE_REPORT) };
  priceCache = { at: Date.now(), prices: out };
  return out;
}
