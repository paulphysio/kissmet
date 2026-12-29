import { describe, expect, it } from "vitest";
import { drawPull, seedFrom, DEMO_PRICE, ALL_TICKERS, BADGES } from "../../aether/src/lib/gacha";
import { b58encode, b58decode } from "../../aether/src/lib/solana";
import { isSig, parseMemo, payoutLines, pullFor, readPayment, LAMPORTS_PER_USD, type ParsedTx, type Mints } from "./claim";

const T = "BRqjQxuZ4pB61AZUvYp1PMb9eW97ZAvwSY1dRNHygSZZ";
const PAYER = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin";
const SIG = b58encode(Uint8Array.from({ length: 64 }, (_, i) => (i * 37 + 11) % 256));

const tx = (memo: string, lamports: number, opts: { to?: string; err?: unknown } = {}): ParsedTx => ({
  meta: { err: opts.err ?? null },
  transaction: { message: { instructions: [
    { program: "system", parsed: { type: "transfer", info: { source: PAYER, destination: opts.to ?? T, lamports } } },
    { program: "spl-memo", parsed: memo },
  ] } },
});

describe("claims", () => {
  it("reads pack and gift memos, and nothing else", () => {
    expect(parseMemo("aether:pack:Leo:25:0123456789ab")).toEqual({ kind: "pack", sign: "Leo", tier: 25, pick: null });
    expect(parseMemo("aether:gift:Pisces:50:exact:0123456789ab")).toEqual({ kind: "gift", sign: "Pisces", tier: 50, gift: "exact", pick: null });
    for (const bad of ["aether:pack:Leo:30:0123456789ab", "aether:pack:Dragon:10:0123456789ab", "aether:pack:Leo:10:xyz", "aether:gift:Leo:10:open:0123456789ab", "hello"]) {
      expect(parseMemo(bad)).toBeNull();
    }
  });

  it("accepts only a full, successful payment to the treasury", () => {
    const memo = "aether:pack:Leo:25:0123456789ab";
    const ok = readPayment(tx(memo, 25 * LAMPORTS_PER_USD), T);
    expect(ok).toMatchObject({ ok: true, payer: PAYER, what: { sign: "Leo", tier: 25 } });
    expect(readPayment(tx(memo, 25 * LAMPORTS_PER_USD - 1), T).ok).toBe(false);
    expect(readPayment(tx(memo, 25 * LAMPORTS_PER_USD, { to: PAYER }), T).ok).toBe(false);
    expect(readPayment(tx(memo, 25 * LAMPORTS_PER_USD, { err: { InstructionError: [0, "x"] } }), T).ok).toBe(false);
    expect(readPayment(tx("aether:pack:Leo:50:0123456789ab", 25 * LAMPORTS_PER_USD), T).ok).toBe(false);
    expect(readPayment(null, T).ok).toBe(false);
  });

  it("pays out exactly the pull the app showed", () => {
    const what = parseMemo("aether:pack:Leo:50:0123456789ab")!;
    expect(pullFor(SIG, what)).toEqual(drawPull(seedFrom(b58decode(SIG), "Leo", 50), "Leo", 50));
  });

  it("pays from today's basket, with the day's card as the badge", () => {
    const what = parseMemo("aether:pack:Leo:25:0123456789ab:7:NVDAx,AAPLx,UBERx")!;
    expect(what.pick).toEqual({ lucky: 7, basket: ["NVDAx", "AAPLx", "UBERx"] });
    const pull = pullFor(SIG, what);
    for (const it of pull.items) expect(["NVDAx", "AAPLx", "UBERx"]).toContain(it.ticker);
    expect(pull.badge).toBe("The Chariot");
    // Only stocks from the sign's element family, at most three, no repeats, lucky 1–9.
    expect(parseMemo("aether:pack:Leo:25:0123456789ab:7:KOx")).toBeNull();
    expect(parseMemo("aether:pack:Leo:25:0123456789ab:7:NVDAx,NVDAx")).toBeNull();
    expect(parseMemo("aether:pack:Leo:25:0123456789ab:0:NVDAx")).toBeNull();
    expect(parseMemo("aether:pack:Leo:25:0123456789ab:7:NVDAx,AAPLx,UBERx,TSLAx")).toBeNull();
    expect(parseMemo("aether:gift:Taurus:10:exact:0123456789ab:4:BRK.Bx")?.pick).toEqual({ lucky: 4, basket: ["BRK.Bx"] });
    // Older memos without a basket still work.
    expect(parseMemo("aether:pack:Leo:25:0123456789ab")?.pick).toBeNull();
  });

  it("turns dollars into test tokens at the demo price, plus one badge", () => {
    const mints: Mints = {
      stocks: Object.fromEntries(ALL_TICKERS.map((t) => [t, `mint-${t}`])),
      badges: Object.fromEntries(BADGES.map((b) => [b, `badge-${b}`])),
    };
    const pull = pullFor(SIG, parseMemo("aether:pack:Aries:10:0123456789ab")!);
    const lines = payoutLines(pull, mints);
    expect(lines).toHaveLength(pull.items.length + 1);
    pull.items.forEach((it, i) => {
      expect(lines[i].mint).toBe(`mint-${it.ticker}`);
      expect(Number(lines[i].amount) / 1e6).toBeCloseTo(it.usd / DEMO_PRICE[it.ticker], 5);
    });
    expect(lines.at(-1)).toMatchObject({ mint: `badge-${pull.badge}`, amount: 1n, decimals: 0 });
    expect(() => payoutLines(pull, { stocks: {}, badges: {} })).toThrow();
  });

  it("every stock in any pool has a demo price", () => {
    for (const t of ALL_TICKERS) expect(DEMO_PRICE[t]).toBeGreaterThan(0);
    expect(ALL_TICKERS).toHaveLength(36);
  });

  it("checks signatures", () => {
    expect(isSig(SIG)).toBe(true);
    expect(isSig(T)).toBe(false);
    expect(isSig("not a sig")).toBe(false);
    expect(isSig(42)).toBe(false);
  });
});
