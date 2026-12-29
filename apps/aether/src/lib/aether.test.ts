import { describe, expect, it } from "vitest";
import { buildChart, resolveBirth, SIGNS as ALL_SIGNS } from "@kissmet/engine";
import { SIGN_CARD, yearCard, wrap as wrapText } from "./card2027";
import { letterValue, nameNumbers, pinnacles, personalYear, universalDay, NUM } from "./numbers";
import { crossings, isRetrograde, lonOf } from "./sky";
import { higherSelf } from "./higher";
import { best, scanDays, scoreDay, worst } from "./lucky";
import { familyOf, luckyNumber, personalDay, tickerNumber, todaysBasket } from "./basket";
import { sha256, utf8 } from "./sha256";
import { drawExact, drawPull } from "./gacha";
import { packMemo, parseMemo } from "./memo";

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

describe("today's basket", () => {
  it("splits the 36 xStocks into four element families of nine", () => {
    const all = (["Aries", "Taurus", "Gemini", "Cancer"] as const).flatMap((sg) => familyOf(sg));
    expect(all).toHaveLength(36);
    expect(new Set(all).size).toBe(36);
    expect(familyOf("Leo")).toEqual(expect.arrayContaining(["AAPLx", "NKEx", "DISx", "TSLAx", "UBERx"]));
    expect(familyOf("Leo").slice(0, 3)).toEqual(["AAPLx", "NKEx", "DISx"]);
  });
  it("numbers tickers the numerology way", () => {
    expect(tickerNumber("NVDAx")).toBe(5); // N5 V4 D4 A1 = 14 → 5
    expect(tickerNumber("BRK.Bx")).toBe(tickerNumber("BRKB"));
  });
  it("works out the personal day from a birthday and a date", () => {
    // Personal year 2027 for 8/19 is 2; plus December (3) and the 29th (11) makes 16 → 7.
    expect(personalDay("1987-08-19", "2027-12-29")).toBe(7);
    expect(luckyNumber(null, "2026-12-29")).toEqual({ n: universalDay("2026-12-29"), from: "today" });
  });
  it("puts numbers in harmony first, then today's biggest moves", () => {
    const moves = [{ ticker: "UBERx", change: -6 }, { ticker: "TSLAx", change: 9 }, { ticker: "AAPLx", change: 0.2 }];
    const b = todaysBasket("Leo", 7, moves);
    expect(b.tickers).toHaveLength(3);
    expect(b.card.name).toBe("The Chariot");
    expect(b.trending).toBe(true);
    const harmonic = b.rows.filter((r) => r.harmony);
    expect(b.rows.slice(0, harmonic.length).every((r) => r.harmony)).toBe(true);
    for (let i = 1; i < harmonic.length; i++) expect(Math.abs(harmonic[i - 1].change ?? 0)).toBeGreaterThanOrEqual(Math.abs(harmonic[i].change ?? 0));
    for (const t of b.tickers) expect(familyOf("Leo")).toContain(t);
  });
  it("still makes a basket with no market data", () => {
    const b = todaysBasket("Pisces", 3, null);
    expect(b.trending).toBe(false);
    expect(b.tickers).toHaveLength(3);
  });
  it("carries the basket in the memo, and refuses a basket from another sign", () => {
    const pick = { lucky: 4, basket: ["KOx", "BRK.Bx"] };
    const m = packMemo("Taurus", 25, "0123456789ab", pick);
    expect(m).toBe("aether:pack:Taurus:25:0123456789ab:4:KOx,BRK.Bx");
    expect(parseMemo(m)?.pick).toEqual(pick);
    expect(parseMemo(packMemo("Leo", 25, "0123456789ab", pick))).toBeNull();
    expect(parseMemo("aether:pack:Leo:25:0123456789ab")?.pick).toBeNull();
  });
  it("draws only from the basket, and the badge is the day's card", () => {
    const pick = { lucky: 2, basket: ["NFLXx", "SPOTx", "AMDx"] };
    for (let i = 0; i < 40; i++) {
      const p = drawPull(sha256(utf8(`b${i}`)), "Pisces", 10, pick);
      for (const it of p.items) expect(pick.basket).toContain(it.ticker);
      expect(p.badge).toBe("The High Priestess");
    }
    const one = drawExact(sha256(utf8("x")), "Pisces", 10, { lucky: 2, basket: ["NFLXx"] });
    expect(one.items).toEqual([{ ticker: "NFLXx", usd: 10 }]);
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
