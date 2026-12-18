import { describe, expect, it } from "vitest";
import { checkout, periodEnd, readPass, renew, signPass, verify } from "./pay";

const env = { STRIPE_SECRET_KEY: "sk_test_x", STRIPE_PRICE_PREMIUM: "price_p", STRIPE_PRICE_REPORT: "price_r", PASS_SECRET: "s3cret" };
const future = Math.floor(Date.now() / 1000) + 30 * 86400;

describe("payments", () => {
  it("signs passes that can't be edited", async () => {
    const pass = await signPass("k", { plan: "report", pair: "ab".repeat(8), exp: 1 });
    expect((await readPass("k", pass))?.pair).toBe("ab".repeat(8));
    const [body, sig] = pass.split(".");
    const forged = btoa(JSON.stringify({ plan: "premium", exp: 9e15 })).replace(/=+$/, "") + "." + sig;
    expect(await readPass("k", forged)).toBeNull();
    expect(await readPass("other", pass)).toBeNull();
    expect(body.length).toBeGreaterThan(0);
  });

  it("starts the right kind of checkout", async () => {
    const calls: { path: string; form?: Record<string, string> }[] = [];
    const fake = async (path: string, init?: { form?: Record<string, string> }) => { calls.push({ path, form: init?.form }); return { url: "https://checkout.stripe.com/x" }; };
    await checkout(env, { plan: "premium" }, fake);
    await checkout(env, { plan: "report", pair: "cd".repeat(8) }, fake);
    expect(calls[0].form?.mode).toBe("subscription");
    expect(calls[0].form?.["line_items[0][price]"]).toBe("price_p");
    expect(calls[1].form?.mode).toBe("payment");
    expect(calls[1].form?.["metadata[pair]"]).toBe("cd".repeat(8));
    expect(calls[1].form?.success_url).toContain("{CHECKOUT_SESSION_ID}");
  });

  it("only gives a pass for a paid session", async () => {
    const unpaid = async () => ({ status: "open", payment_status: "unpaid", metadata: { plan: "report", pair: "ab".repeat(8) } });
    expect(await verify(env, "cs_test_1234567890", unpaid)).toBeNull();
    const paid = async () => ({ status: "complete", payment_status: "paid", metadata: { plan: "premium" },
      subscription: { id: "sub_1", status: "active", items: { data: [{ current_period_end: future }] } } });
    const r = await verify(env, "cs_test_1234567890", paid);
    expect(r?.p.plan).toBe("premium");
    expect(r!.p.exp).toBeGreaterThan(future * 1000);
  });

  it("renews or ends premium with the subscription", async () => {
    const pass = await signPass(env.PASS_SECRET, { plan: "premium", sub: "sub_1", exp: Date.now() });
    expect((await renew(env, pass, async () => ({ status: "active", current_period_end: future })))?.p.exp).toBeGreaterThan(Date.now());
    expect(await renew(env, pass, async () => ({ status: "canceled", current_period_end: future }))).toBeNull();
  });

  it("reads the period end from old and new Stripe shapes", () => {
    expect(periodEnd({ current_period_end: 10 })).toBe(10000);
    expect(periodEnd({ items: { data: [{ current_period_end: 20 }] } })).toBe(20000);
  });
});
