import { describe, expect, it } from "vitest";
import { cardOfTheDay, cardText, decodeReading, draw, encodeCards, MAJOR, SPREADS, summary } from "./tarot";

// Small seeded generator so tests are repeatable.
const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

describe("tarot", () => {
  it("has 22 complete cards", () => {
    expect(MAJOR).toHaveLength(22);
    for (const c of MAJOR) for (const k of ["meaning", "up", "rev", "love", "loveRev"] as const) expect(c[k].length).toBeGreaterThan(10);
  });

  it("draws distinct cards", () => {
    for (let s = 1; s < 50; s++) {
      const d = draw(5, seeded(s));
      expect(new Set(d.map((x) => x.card.n)).size).toBe(5);
    }
  });

  it("gives every spread a reading", () => {
    for (const sp of SPREADS) for (let s = 1; s < 30; s++) {
      const d = draw(sp.positions.length, seeded(s));
      const r = summary(sp, d);
      expect(r.verdict.length).toBeGreaterThan(2);
      expect(r.lines.length).toBeGreaterThan(0);
      d.forEach((x, i) => expect(cardText(x, sp.positions[i]).length).toBeGreaterThan(5));
    }
  });

  it("reversed softens a yes", () => {
    const sun = MAJOR.find((c) => c.name === "The Sun")!;
    const yesno = SPREADS.find((s) => s.id === "yesno")!;
    expect(summary(yesno, [{ card: sun, reversed: false }]).verdict).toBe("Yes.");
    expect(summary(yesno, [{ card: sun, reversed: true }]).verdict).toMatch(/maybe/i);
  });

  it("keeps the daily card stable", () => {
    expect(cardOfTheDay("1990-01-01", "2026-12-16")).toBe(cardOfTheDay("1990-01-01", "2026-12-16"));
  });
});

describe("saved readings", () => {
  it("round-trips every spread exactly", () => {
    for (const sp of SPREADS) for (let s = 1; s < 20; s++) {
      const d = draw(sp.positions.length, seeded(s));
      const back = decodeReading(sp.id, JSON.parse(JSON.stringify(encodeCards(d))));
      expect(back?.spread.id).toBe(sp.id);
      expect(back?.cards.map((c) => [c.card.name, c.reversed])).toEqual(d.map((c) => [c.card.name, c.reversed]));
      expect(summary(back!.spread, back!.cards)).toEqual(summary(sp, d));
    }
  });

  it("rejects damaged or mismatched data", () => {
    const three = encodeCards(draw(3, seeded(7)));
    expect(decodeReading("ppf", three.slice(0, 2))).toBeNull();      // wrong count
    expect(decodeReading("nope", three)).toBeNull();                 // unknown spread
    expect(decodeReading("ppf", [{ n: "XXX", r: false }, ...three.slice(1)])).toBeNull(); // unknown card
    expect(decodeReading("ppf", "junk")).toBeNull();
    expect(decodeReading("ppf", [null, null, null])).toBeNull();
  });
});
