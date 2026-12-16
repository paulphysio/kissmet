import { describe, expect, it } from "vitest";
import { guidedReading, handElement, isPalmReading, PALM_QUESTIONS } from "./palm";

describe("palm", () => {
  it("maps palm shape and finger length to the four hand types", () => {
    expect(handElement("square", "short")).toBe("earth");
    expect(handElement("square", "long")).toBe("air");
    expect(handElement("long", "short")).toBe("fire");
    expect(handElement("long", "long")).toBe("water");
  });

  it("builds a full reading from every combination of line answers", () => {
    const pick = (k: string) => PALM_QUESTIONS.find((q) => q.key === k)!.options.map((o) => o.value);
    for (const heart of pick("heart")) for (const head of pick("head")) for (const life of pick("life")) for (const fate of pick("fate")) {
      const r = guidedReading({ palm: "long", fingers: "short", heart, head, life, fate });
      expect(r.shape).toBe("fire");
      expect(isPalmReading(r)).toBe(true);
      for (const k of ["heart", "head", "life", "fate"] as const) expect(r[k].meaning.length).toBeGreaterThan(20);
    }
  });

  it("never ties the life line to lifespan or health", () => {
    const life = PALM_QUESTIONS.find((q) => q.key === "life")!;
    for (const o of life.options) expect(`${o.seen} ${o.meaning}`).not.toMatch(/\b(die|death|illness|sick|lifespan|years? left|live long)\b/i);
  });

  it("rejects malformed server readings", () => {
    expect(isPalmReading(null)).toBe(false);
    expect(isPalmReading({ shape: "metal" })).toBe(false);
  });
});
