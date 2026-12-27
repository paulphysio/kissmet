import { describe, expect, it } from "vitest";
import { SIGNS } from "@kissmet/engine";
import { drawExact, drawPull, EV, ODDS, poolFor, seedFrom } from "./gacha";
import { hex, sha256, utf8 } from "./sha256";
import { b58decode, b58encode, transferWithMemo } from "./solana";

const seed = (s: string) => sha256(utf8(s));

describe("stock pack draws", () => {
  it("odds add up to 100% and pay back about 85%", () => {
    expect(ODDS.reduce((s, o) => s + o.p, 0)).toBeCloseTo(1, 9);
    expect(EV).toBeGreaterThan(0.84);
    expect(EV).toBeLessThan(0.87);
  });

  it("the same seed always gives the same pull", () => {
    expect(drawPull(seed("a"), "Leo", 10)).toEqual(drawPull(seed("a"), "Leo", 10));
    expect(drawPull(seed("a"), "Leo", 10)).not.toEqual(drawPull(seed("b"), "Leo", 10));
  });

  it("items add up to the total and come from the sign's pool", () => {
    for (let i = 0; i < 300; i++) {
      const sign = SIGNS[i % 12];
      const p = drawPull(seed(`x${i}`), sign, 25);
      const sum = p.items.reduce((s, x) => s + x.usd, 0);
      expect(Math.abs(sum - p.total)).toBeLessThan(0.011);
      for (const it of p.items) expect(poolFor(sign)).toContain(it.ticker);
      expect(new Set(p.items.map((x) => x.ticker)).size).toBe(p.items.length);
    }
  });

  it("matches the odds over many pulls", () => {
    const n = 20000;
    let paid = 0;
    const count: Record<string, number> = {};
    for (let i = 0; i < n; i++) {
      const p = drawPull(seed(`odds${i}`), "Aries", 10);
      count[p.rarity] = (count[p.rarity] ?? 0) + 1;
      paid += p.total;
    }
    expect(count.Common / n).toBeCloseTo(0.72, 1);
    expect(count.Rare / n).toBeCloseTo(0.2, 1);
    expect(paid / (n * 10)).toBeGreaterThan(0.8);
    expect(paid / (n * 10)).toBeLessThan(0.91);
  });

  it("exact gifts pay the full amount", () => {
    const p = drawExact(seed("g"), "Pisces", 50);
    expect(p.items.reduce((s, x) => s + x.usd, 0)).toBeCloseTo(50, 2);
    expect(p.items[0].ticker).not.toBe(p.items[1].ticker);
  });

  it("seeds differ by sign and tier for the same signature", () => {
    const sig = new Uint8Array(64).fill(7);
    expect(hex(seedFrom(sig, "Leo", 10))).not.toBe(hex(seedFrom(sig, "Leo", 25)));
    expect(hex(seedFrom(sig, "Leo", 10))).not.toBe(hex(seedFrom(sig, "Virgo", 10)));
  });
});

describe("solana helpers", () => {
  it("sha256 matches a known vector", () => {
    expect(hex(sha256(utf8("abc")))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("base58 round-trips, keeping leading zeros", () => {
    const b = new Uint8Array([0, 0, 1, 2, 255, 128]);
    expect(Array.from(b58decode(b58encode(b)))).toEqual(Array.from(b));
    expect(b58decode("11111111111111111111111111111111")).toEqual(new Uint8Array(32));
  });
  it("builds a one-signature transfer + memo transaction", () => {
    const a = "HyAsJhtJ36AxifVrjoPUNCPZKTH8GugWdc4mvDGqibQ1";
    const tx = transferWithMemo(a, a, 100_000_000, "aether:pack:Leo:10:x", a);
    expect(tx[0]).toBe(1);
    expect(Array.from(tx.slice(65, 68))).toEqual([1, 0, 2]);
  });
});
