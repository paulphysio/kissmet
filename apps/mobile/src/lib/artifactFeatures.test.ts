// Tests for the features brought over from Vipasana's design: Today, dating
// advice, libido, real-life scenarios and the per-system pages.
import { describe, expect, it } from "vitest";
import { compatibility, profile, type Person } from "@kissmet/engine";
import { fortuneCookie, moonNow, personalDay } from "./today";
import { bottomLine, flags, impress, luckyCharm } from "./advice";
import { BODY, bodyMatch, bodyRead, libidoMatch, libidoRead, libidoScore } from "./libido";
import { scenarios } from "./scenarios";
import { birthCard, blueprint, SYSTEMS, systemRows, toThem } from "./systems";

const a: Person = { name: "Vip", birth: { date: "1987-08-19", time: "11:00", tz: "Asia/Kolkata", lat: 28.61, lon: 77.21 } };
const b: Person = { name: "Tide", birth: { date: "1997-11-02", time: "22:10", tz: "Asia/Kolkata", lat: 12.97, lon: 77.59 } };
const c = compatibility(a, b);

describe("today", () => {
  it("finds the real moon phase", () => {
    // 2024-01-11 was a new moon; 2024-01-25 a full moon.
    expect(moonNow(new Date("2024-01-11T12:00:00Z")).phase).toBe("New moon");
    const full = moonNow(new Date("2024-01-25T18:00:00Z"));
    expect(full.phase).toBe("Full moon");
    expect(full.lit).toBeGreaterThan(95);
  });

  it("works out the personal day", () => {
    // Birth 08-19, year 2026: 8 + 1 + 1 = 10 → 1. Month 12: 1 + 12 = 13 → 4. Day 19: 4 + 10 = 14 → 5.
    const d = personalDay("1987-08-19", "2026-12-19");
    expect(d.year).toBe(1);
    expect(d.day).toBe(5);
    expect(d.text.length).toBeGreaterThan(10);
  });

  it("bakes a daily fortune cookie from the chart", () => {
    const f = fortuneCookie(a, a.birth.date, "2026-12-21", "Asia/Kolkata");
    expect(f.fortune).toBe(personalDay(a.birth.date, "2026-12-21").text);
    expect(f.luckyColour.name).not.toBe(f.unluckyColour.name);
    expect(f.luckyTime).not.toBe(f.unluckyTime);
    expect(f.luckyTime).toMatch(/^\d+(am|pm)–\d+(am|pm)$/);
    expect(f.tip.length).toBeGreaterThan(20);
    // Same person, same day: same cookie. Another day can differ.
    expect(fortuneCookie(a, a.birth.date, "2026-12-21", "Asia/Kolkata")).toEqual(f);
  });

  it("gives everyone a cookie across a whole month", () => {
    for (let d = 1; d <= 31; d++) {
      const day = `2027-01-${String(d).padStart(2, "0")}`;
      for (const p of [a, b]) {
        const f = fortuneCookie(p, p.birth.date, day, "Asia/Kolkata");
        expect(f.luckyTime).not.toBe(f.unluckyTime);
        expect(f.luckyColour.hex).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });
});

describe("dating advice", () => {
  it("splits the lucky charm into peace and prosperity", () => {
    const l = luckyCharm(c);
    expect(l.score).toBe(c.readings.luckyCharm);
    for (const x of [l.peace, l.prosperity]) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(100); }
  });

  it("says how to impress them, from their Venus", () => {
    const i = impress(c);
    expect(i.why).toContain("Tide's Venus");
    for (const v of Object.values(i)) expect(v.length).toBeGreaterThan(5);
  });

  it("lists green and red flags and a bottom line", () => {
    const f = flags(c);
    expect(f.green.length).toBeGreaterThan(0);
    expect(f.red.length).toBeGreaterThan(0);
    const bl = bottomLine(c);
    expect(bl.strongest).not.toBe(bl.weakest);
  });
});

describe("libido and scenarios", () => {
  it("keeps libido in range and the pair read names both people", () => {
    const s = libidoScore(c.A.chart);
    expect(s).toBeGreaterThanOrEqual(18);
    expect(s).toBeLessThanOrEqual(98);
    expect(libidoRead(c.A.chart).rows.length).toBeGreaterThan(5);
    const m = libidoMatch(c.A, c.B).map((r) => r.text).join(" ");
    expect(m).toContain("Vip");
    expect(m).toContain("Tide");
  });

  it("writes twelve scenarios about the two of them", () => {
    const s = scenarios(c);
    expect(s).toHaveLength(12);
    expect(s.map((x) => x.text).join(" ")).toContain("Tide");
  });
});

describe("system pages", () => {
  const p = profile("Vip", a.birth);

  it("has rows for every chart system", () => {
    for (const k of ["west", "num", "bazi", "tarot", "love", "intim"] as const) {
      expect(systemRows(k, p, {}, 2026).length).toBeGreaterThan(2);
    }
    expect(systemRows("blood", p, {}, 2026)).toEqual([]);
    expect(systemRows("blood", p, { blood: "O" }, 2026)[0].title).toBe("Blood group O");
    expect(SYSTEMS).toHaveLength(10);
  });

  it("finds the tarot birth card", () => {
    // 8 + 19 + 1987 = 2014 → 2+0+1+4 = 7: The Chariot.
    expect(birthCard("1987-08-19").name).toBe("The Chariot");
  });

  it("turns you into they for other people", () => {
    expect(toThem("You need your space, and you're right to want it yourself.")).toBe("They need their space, and they're right to want it themselves.");
    expect(toThem("Watch for people who dim you or ignore you.")).toBe("Watch for people who dim them or ignore them.");
  });

  it("builds a love blueprint with four parts", () => {
    expect(blueprint(p).map((r) => r.title)).toEqual(["Where your signals agree", "Where they clash", "Best matches", "Watch for"]);
  });
});

describe("where each sign loves to be touched", () => {
  it("covers all twelve signs, head to feet, without explicit words", () => {
    expect(BODY).toHaveLength(12);
    expect(BODY[0][0]).toContain("head");
    expect(BODY[11][0]).toBe("feet");
    expect(JSON.stringify(BODY)).not.toMatch(/\b(penis|vagina|genital|breast|nipple|orgasm|clitoris)/i);
  });

  it("reads your Sun (Leo for 19 August) and adds Venus when it differs", () => {
    const rows = bodyRead(c.A.chart);
    expect(rows[0].title).toMatch(/^Sun in Leo: back and spine/);
    expect(rows.at(-1)!.text).toContain("ask");
  });

  it("gives both people's spots for a couple", () => {
    const rows = bodyMatch(c.A, c.B);
    expect(rows.map((r) => r.title)).toEqual(["Vip", "Tide", "Ask first"]);
    expect(rows[1].text).toContain("Sun in Scorpio");
  });

  it("appears on your own intimacy page", () => {
    const rows = systemRows("intim", profile("Vip", a.birth), {}, 2026);
    expect(rows.some((r) => r.title.startsWith("Where you love to be touched · Sun in Leo"))).toBe(true);
    expect(rows.at(-1)!.title).toBe("Consent");
  });
});
