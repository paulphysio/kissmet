import { describe, expect, it } from "vitest";
import { bestDates, compatibility, dailyFacts } from "@kissmet/engine";
import { freeAnswer, QUICK } from "./answers";

const c = compatibility(
  { name: "Ember", birth: { date: "1999-03-21", time: "07:45", tz: "Africa/Lagos", lat: 6.52, lon: 3.38 } },
  { name: "Tide", birth: { date: "1997-11-02", time: "22:10", tz: "Asia/Kolkata", lat: 12.97, lon: 77.59 } },
);
const today = dailyFacts(c.B.chart, "2026-12-16", "Africa/Lagos");
const dates = bestDates(c.A.chart, c.B.chart, 2026, 12, "Africa/Lagos", 3, "2026-12-16");

describe("free answers", () => {
  it("answers every quick question with a verdict, reasons and a tip", () => {
    for (const q of QUICK) {
      const a = freeAnswer(q.id, c, today, dates);
      expect(a.verdict.length, q.id).toBeGreaterThan(5);
      expect(a.bullets.length, q.id).toBeGreaterThan(0);
      expect(a.bullets.every((b) => b && !b.includes("undefined")), q.id).toBe(true);
      expect(a.tip.length, q.id).toBeGreaterThan(5);
    }
  });
  it("never claims to know whether someone cheats", () => {
    expect(freeAnswer("trust", c, today, dates).verdict).toMatch(/no chart can tell/i);
  });
});
