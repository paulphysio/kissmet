import { describe, expect, it } from "vitest";
import { buildChart, resolveBirth, SIGNS as ALL_SIGNS } from "@kissmet/engine";
import { SIGN_CARD, yearCard, wrap as wrapText } from "./card2027";
import { letterValue, nameNumbers, pinnacles, personalYear, universalDay, NUM } from "./numbers";
import { crossings, isRetrograde, lonOf } from "./sky";
import { higherSelf } from "./higher";
import { best, scanDays, scoreDay, worst } from "./lucky";
import { lifeCourse, lifeMarkers, DOMAINS, STAGES } from "./life";

const chart = (date: string, time?: string) => buildChart(resolveBirth({ date, time, tz: "Asia/Kolkata", lat: 28.61, lon: 77.21 }));
const vip = chart("1987-08-19", "11:00");

describe("numerology", () => {
  it("letter values follow the Pythagorean table", () => {
    expect([..."ajs"].map(letterValue)).toEqual([1, 1, 1]);
    expect([..."irz"].map(letterValue)).toEqual([9, 9, 8]);
  });
  it("name numbers", () => {
    // J1 O6 H8 N5 = 20 → 2; vowels O6 → 6; consonants J1 H8 N5 = 14 → 5
    expect(nameNumbers("John")).toEqual({ expression: 2, soulUrge: 6, personality: 5 });
    expect(nameNumbers("José")).toEqual(nameNumbers("Jose"));
    expect(nameNumbers("  ")).toBeNull();
  });
  it("pinnacles cover a life in four chapters", () => {
    const p = pinnacles(1987, 8, 19); // life path 7 → first chapter ends at 29
    expect(p.map((x) => [x.from, x.to])).toEqual([[0, 29], [29, 38], [38, 47], [47, null]]);
    for (const x of p) expect(NUM[x.number]).toBeDefined();
    for (const x of p) expect(NUM[x.challenge]).toBeDefined();
  });
  it("personal year and universal day", () => {
    expect(personalYear(8, 19, 2026)).toBe(1); // 8 + 1 + 1 = 10 → 1
    expect(universalDay("2026-12-25")).toBe(2); // 2+0+2+6+1+2+2+5 = 20 → 2
  });
});

describe("sky", () => {
  it("finds Saturn returning about 29.5 years after birth", () => {
    const birth = vip.birth.utc;
    const hits = crossings("Saturn", lonOf("Saturn", birth), [0], new Date(birth.getTime() + 2e10), new Date(birth.getTime() + 33 * 3.156e10), 8);
    const age = (hits[0][0].first.getTime() - birth.getTime()) / 3.156e10;
    expect(age).toBeGreaterThan(28);
    expect(age).toBeLessThan(31);
  });
  it("knows Mercury was retrograde in early April 2025", () => {
    expect(isRetrograde("Mercury", new Date("2025-03-25T12:00:00Z"))).toBe(true);
    expect(isRetrograde("Mercury", new Date("2025-05-10T12:00:00Z"))).toBe(false);
  });
});

describe("higher self", () => {
  it("reads soul direction and numbers", () => {
    const h = higherSelf(vip, "Vipasana Example");
    expect(h.soul[0].title).toMatch(/North Node in \w+/);
    expect(h.southNode).not.toBe(h.northNode);
    expect(h.numbers.map((r) => r.title).join(" ")).toMatch(/Life path 7.*Higher self.*Expression.*Soul urge/);
    expect(h.headline.length).toBeGreaterThan(20);
    expect(h.notes).toEqual([]);
  });
  it("asks for the name and time when missing", () => {
    const h = higherSelf(chart("1990-01-01"), "");
    expect(h.notes.length).toBe(2);
  });
});

describe("lucky days", () => {
  const input = { me: vip, goal: "sign" as const, tz: "Asia/Kolkata" };
  it("is deterministic and in range", () => {
    const a = scoreDay(input, "2026-12-25"), b = scoreDay(input, "2026-12-25");
    expect(a).toEqual(b);
    expect(a.score).toBeGreaterThanOrEqual(0);
    expect(a.score).toBeLessThanOrEqual(100);
    expect(a.weekday).toBe("Friday");
    expect(a.hour).toMatch(/^\d+(am|pm)–\d+(am|pm)$/);
  });
  it("marks Mercury retrograde as a warning for signing", () => {
    const d = scoreDay(input, "2025-03-25");
    expect(d.warnings.join(" ")).toMatch(/Mercury retrograde/);
  });
  it("best and worst days differ and are sorted", () => {
    const all = scanDays(input, "2027-01-01", 60);
    expect(all).toHaveLength(60);
    const b = best(all), w = worst(all);
    expect(b[0].score).toBeGreaterThanOrEqual(b[b.length - 1].score);
    expect(b[0].score).toBeGreaterThan(w[0].score);
    expect(new Set(all.map((d) => d.score)).size).toBeGreaterThan(8);
  });
  it("uses a project's founding chart too", () => {
    const project = { name: "Aether", chart: chart("2026-12-01") };
    const d = scoreDay({ ...input, goal: "launch", project }, "2027-01-10");
    expect(d.score).toBeGreaterThanOrEqual(0);
  });
});

describe("life course", () => {
  const markers = lifeMarkers(vip);
  it("finds the classic life markers at the classic ages", () => {
    const at = (t: string) => markers.filter((m) => m.title === t).map((m) => m.age);
    expect(at("First Saturn return")[0]).toBeGreaterThan(28);
    expect(at("First Saturn return")[0]).toBeLessThan(31);
    expect(at("Second Saturn return")[0]).toBeGreaterThan(57);
    expect(at("Jupiter return").length).toBeGreaterThanOrEqual(6);
    expect(at("Jupiter return")[0]).toBeGreaterThan(11);
    expect(at("Jupiter return")[0]).toBeLessThan(13);
    expect(at("Uranus opposition")[0]).toBeGreaterThan(38);
    expect(at("Uranus opposition")[0]).toBeLessThan(45);
    expect(at("Nodal return")[0]).toBeGreaterThan(18);
    expect(at("Nodal return")[0]).toBeLessThan(19.5);
  });
  it("reads every stage across every area", () => {
    const lc = lifeCourse(vip, "2026-12-25", markers);
    expect(lc.age).toBe(39);
    expect(lc.stages).toHaveLength(STAGES.length);
    expect(lc.stages.filter((s) => s.now).map((s) => s.stage.id)).toEqual(["middle"]);
    for (const s of lc.stages) {
      expect(s.areas.map((a) => a.id)).toEqual(DOMAINS.map((d) => d.id));
      for (const a of s.areas) expect(a.text.length).toBeGreaterThan(30);
    }
    expect(lc.years.map((y) => y.year)).toEqual([2026, 2027, 2028]);
    expect(lc.upcoming.every((m) => m.date >= "2026-12-25")).toBe(true);
  });
  it("never predicts death or illness", () => {
    const lc = lifeCourse(vip, "2026-12-25", markers);
    const all = lc.stages.flatMap((s) => s.areas.map((a) => a.text)).join(" ").toLowerCase();
    expect(all).not.toMatch(/\b(you will die|death|cancer|disease|illness)\b/);
  });
});


describe("2027 card", () => {
  it("has a full card for every sign, with three distinct tickers", () => {
    for (const s of ALL_SIGNS) {
      const c = SIGN_CARD[s];
      expect(c.title && c.line && c.basket).toBeTruthy();
      expect(new Set(c.tickers).size).toBe(3);
    }
  });
  it("adds the 2027 personal year only when the birthday is known", () => {
    expect(yearCard("Leo").number).toBeUndefined();
    // 8 + 19 + 2027 → 8 + 1 + 2 = 11 → 2
    expect(yearCard("Leo", "Vip", "1987-08-19").number).toBe(2);
  });
  it("never puts a birth date on the card", () => {
    expect(JSON.stringify(yearCard("Leo", "Vip", "1987-08-19"))).not.toContain("1987");
  });
  it("wraps and caps lines", () => {
    const lines = wrapText("one two three four five six", 9, (s) => s.length, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith("…")).toBe(true);
  });
});
