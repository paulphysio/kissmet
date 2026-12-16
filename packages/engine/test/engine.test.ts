import { describe, expect, it } from "vitest";
import {
  ascendant, bestDates, buildChart, compatibility, dailyFacts, digest,
  positionsAt, resolveBirth, signOf, type Person,
} from "../src/index";
import { baziChart } from "../src/bazi";
import { lifePath, numerology } from "../src/numerology";

const ada: Person = { name: "Ember", birth: { date: "1999-03-21", time: "07:45", tz: "Africa/Lagos", lat: 6.5244, lon: 3.3792 }, bloodGroup: "O" };
const ravi: Person = { name: "Tide", birth: { date: "1997-11-02", time: "22:10", tz: "Asia/Kolkata", lat: 12.9716, lon: 77.5946 }, bloodGroup: "A" };

describe("time", () => {
  it("converts local birth time to UTC with the zone's offset", () => {
    expect(resolveBirth({ date: "2000-01-01", time: "05:30", tz: "Asia/Kolkata" }).utc.toISOString()).toBe("2000-01-01T00:00:00.000Z");
    expect(resolveBirth({ date: "2021-07-04", time: "12:00", tz: "America/New_York" }).utc.toISOString()).toBe("2021-07-04T16:00:00.000Z");
    expect(resolveBirth({ date: "2021-01-04", time: "12:00", tz: "America/New_York" }).utc.toISOString()).toBe("2021-01-04T17:00:00.000Z");
  });
  it("rejects malformed input", () => {
    expect(() => resolveBirth({ date: "2000-13", tz: "UTC" })).toThrow();
    expect(() => resolveBirth({ date: "2000-01-01", time: "25:00", tz: "UTC" })).toThrow();
  });
});

describe("astronomy", () => {
  it("matches J2000 reference positions", () => {
    const p = positionsAt(new Date("2000-01-01T12:00:00Z"));
    expect(p.Sun).toBeGreaterThan(280.0);
    expect(p.Sun).toBeLessThan(280.8);
    expect(signOf(p.Moon)).toBe("Scorpio");
  });
  it("puts the ascendant at 0° Cancer when the MC is 0° Aries on the equator", () => {
    // Find an instant with RAMC ≈ 0 at lon 0 by scanning one sidereal day.
    let best = { asc: 0, err: 999 };
    for (let m = 0; m < 1440; m += 1) {
      const t = new Date(Date.UTC(2000, 2, 21, 0, m));
      const asc = ascendant(t, 0, 0);
      const err = Math.abs(asc - 90);
      if (err < best.err) best = { asc, err };
    }
    expect(best.err).toBeLessThan(0.5);
  });
});

describe("bazi", () => {
  const chartFor = (date: string, time = "12:00") => buildChart(resolveBirth({ date, time, tz: "Asia/Shanghai" }));
  it("1949-10-01 is a Jia Zi day", () => {
    expect(baziChart(chartFor("1949-10-01")).day.label).toBe("Jia Zi");
  });
  it("turns the year at Lichun, not on 1 January", () => {
    expect(baziChart(chartFor("2000-01-15")).year.label).toBe("Ji Mao");
    expect(baziChart(chartFor("2000-03-01")).year.label).toBe("Geng Chen");
    expect(baziChart(chartFor("1984-06-01")).year.label).toBe("Jia Zi");
  });
  it("first solar month of 2000 is Wu Yin", () => {
    expect(baziChart(chartFor("2000-02-20")).month.label).toBe("Wu Yin");
  });
});

describe("numerology", () => {
  it("computes life paths, keeping master numbers", () => {
    expect(lifePath(1990, 7, 15)).toBe(5);
    expect(lifePath(1985, 11, 29)).toBe(9);
    expect(lifePath(1992, 2, 20)).toBe(7);
  });
  it("scores same-family numbers highly", () => {
    expect(numerology(1, 5).score).toBeGreaterThan(numerology(1, 8).score);
  });
});

describe("compatibility", () => {
  const c = compatibility(ada, ravi);
  it("returns bounded scores and all five readings", () => {
    expect(c.overall).toBeGreaterThanOrEqual(0);
    expect(c.overall).toBeLessThanOrEqual(100);
    for (const v of Object.values(c.readings)) expect(v).toBeGreaterThanOrEqual(0);
    expect(Object.keys(c.readings)).toHaveLength(5);
    expect(c.systems.vedic.total).toBeLessThanOrEqual(36);
  });
  it("keeps the headline score inside the range of the five readings", () => {
    for (const pair of [[ada, ravi], [ravi, ada], [ada, { ...ada, name: "Copy" }]] as const) {
      const x = compatibility(pair[0], pair[1]);
      const rv = Object.values(x.readings);
      expect(x.overall).toBeGreaterThanOrEqual(Math.min(...rv));
      expect(x.overall).toBeLessThanOrEqual(Math.max(...rv));
    }
  });
  it("is deterministic and symmetric where it should be", () => {
    const again = compatibility(ada, ravi);
    expect(again.overall).toBe(c.overall);
    const flipped = compatibility(ravi, ada);
    expect(flipped.systems.vedic.total).toBe(c.systems.vedic.total);
    expect(flipped.systems.bazi.score).toBe(c.systems.bazi.score);
  });
  it("scores a self-match at 28/36: everything but Nadi", () => {
    expect(compatibility(ada, { ...ada, name: "Copy" }).systems.vedic.total).toBe(28);
  });
  it("drops blood group weight when it is missing", () => {
    const noBlood = compatibility({ ...ada, bloodGroup: undefined }, ravi);
    expect(noBlood.weights.blood).toBeUndefined();
    expect(noBlood.systems.blood).toBeUndefined();
  });
  it("flags an unknown birth time", () => {
    const x = compatibility({ ...ada, birth: { date: "1999-03-21", tz: "Africa/Lagos" } }, ravi);
    expect(x.caveats.join(" ")).toMatch(/birth time unknown/);
    expect(x.A.chart.lon.Ascendant).toBeUndefined();
  });
  it("produces a compact digest for the writer", () => {
    const d = digest(c);
    expect(d.topAspects.length).toBeGreaterThan(0);
    expect(JSON.stringify(d).length).toBeLessThan(6000);
  });
});

describe("daily", () => {
  const c = compatibility(ada, ravi);
  it("gives a mood and a talk window", () => {
    const f = dailyFacts(c.B.chart, "2026-12-16", "Africa/Lagos");
    expect(["open", "slow", "touchy", "low-energy", "intense", "steady"]).toContain(f.mood);
    expect(f.talkWindow.label.length).toBeGreaterThan(0);
  });
  it("finds three best dates inside the month, in order", () => {
    const ds = bestDates(c.A.chart, c.B.chart, 2027, 1, "Africa/Lagos");
    expect(ds).toHaveLength(3);
    expect(ds.every((d) => d.date.startsWith("2027-01-"))).toBe(true);
    expect([...ds].sort((a, b) => a.date.localeCompare(b.date))).toEqual(ds);
  });
  it("never suggests a date that has already passed", () => {
    const ds = bestDates(c.A.chart, c.B.chart, 2027, 1, "Africa/Lagos", 3, "2027-01-25");
    expect(ds.every((d) => d.date >= "2027-01-25")).toBe(true);
  });
});

describe("dosha cancellation", () => {
  it("cancels Bhakoot when both rashis share a lord (Mesha and Vrischika, Mars)", () => {
    const c = compatibility(ada, ravi);
    expect(c.systems.vedic.A.rashi).toBe("Mesha");
    expect(c.systems.vedic.B.rashi).toBe("Vrischika");
    expect(c.systems.vedic.doshas).toContain("Bhakoot dosha (cancelled: both rashis ruled by Mars)");
  });
});

describe("profile", async () => {
  const { profile } = await import("../src/profile");
  it("finds the big three, day birth and a witch type", () => {
    // 19 Aug 1987, 11:00 in Delhi: Sun Leo, Moon Gemini, Scorpio rising, daytime.
    const p = profile("V", { date: "1987-08-19", time: "11:00", tz: "Asia/Kolkata", lat: 28.61, lon: 77.21 });
    expect(p.bigThree).toEqual({ sun: "Leo", moon: "Gemini", rising: "Scorpio" });
    expect(p.dayBirth).toBe(true);
    expect(p.witch.light).toBe("day");
    expect(p.vedic.nakshatra).toBe("Mrigashira");
    expect(Object.values(p.elements).reduce((s, x) => s + x, 0)).toBe(11);
  });
  it("leaves rising and light out without a birth time", () => {
    const p = profile("P", { date: "2000-12-07", tz: "Africa/Lagos" });
    expect(p.bigThree.rising).toBeUndefined();
    expect(p.dayBirth).toBeUndefined();
    expect(p.witch.light).toBe("unknown");
    expect(p.caveats.length).toBe(1);
  });
  it("calls a midnight birth a night birth", () => {
    const p = profile("N", { date: "2000-12-07", time: "00:30", tz: "Africa/Lagos", lat: 6.45, lon: 3.4 });
    expect(p.dayBirth).toBe(false);
  });
});
