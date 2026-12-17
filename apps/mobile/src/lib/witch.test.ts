import { describe, expect, it } from "vitest";
import { profile } from "@kissmet/engine";
import { DREAM_STEP, DREAM_THEME, dreamReading, hasDreams, mainElement, many, QUESTIONS, witchReading, type QuizAnswers } from "./witch";

const dayBorn = profile("V", { date: "1987-08-19", time: "11:00", tz: "Asia/Kolkata", lat: 28.61, lon: 77.21 });
const nightBorn = profile("N", { date: "1990-05-05", time: "00:30", tz: "Africa/Lagos", lat: 6.52, lon: 3.38 });
const noTime = profile("U", { date: "2000-12-07", tz: "Africa/Lagos" });
const base: QuizAnswers = { element: "fire", hour: "night", craft: "dreams", mood: "romantic", taken: "2026-12-16" };

describe("dream part of the quiz", () => {
  it("asks the two dream questions last", () => {
    expect(QUESTIONS.slice(DREAM_STEP).map((q) => q.key)).toEqual(["dreams", "dreamTheme"]);
    expect(QUESTIONS[DREAM_STEP].ask("Ember")).toContain("Ember");
  });

  it("keeps old quizzes working without dreams", () => {
    expect(hasDreams(base)).toBe(false);
    expect(witchReading(dayBorn, base).dream).toBeNull();
    expect(witchReading(dayBorn, base).title).toMatch(/Witch/);
  });

  it("reads every theme, for day, night and unknown birth times", () => {
    for (const p of [dayBorn, nightBorn, noTime]) for (const theme of Object.keys(DREAM_THEME)) {
      const d = dreamReading(p, { ...base, dreams: "rarely", dreamTheme: theme as QuizAnswers["dreamTheme"] })!;
      expect(d.style).toMatch(/Moon/);
      expect(d.themes[0].meaning.length).toBeGreaterThan(30);
      expect(d.ritual.length).toBeGreaterThan(20);
    }
    const day = dreamReading(dayBorn, { ...base, dreams: "vivid", dreamTheme: "ex" })!;
    expect(day.hour).toMatch(/before waking/);
    expect(day.style).toMatch(/^Air Moon/); // Gemini Moon
    expect(dreamReading(nightBorn, { ...base, dreams: "vivid", dreamTheme: "ex" })!.hour).toMatch(/first hours/);
    expect(dreamReading(noTime, { ...base, dreams: "vivid", dreamTheme: "ex" })!.hour).toMatch(/Add a birth time/);
  });

  it("speaks about them for other people", () => {
    expect(dreamReading(dayBorn, { ...base, dreams: "vivid", dreamTheme: "water" }, "Vip")!.hour).toMatch(/their/);
  });
});

describe("several answers per question", () => {
  it("marks which questions take several answers", () => {
    const max = Object.fromEntries(QUESTIONS.map((q) => [q.key, q.max ?? 1]));
    expect(max).toEqual({ element: 2, hour: 1, craft: 3, mood: 2, dreams: 1, dreamTheme: 3 });
  });

  it("reads old single answers and new lists the same way", () => {
    expect(many("fire")).toEqual(["fire"]);
    expect(many(["water", "fire"])).toEqual(["water", "fire"]);
    expect(many(undefined)).toEqual([]);
    expect(witchReading(dayBorn, base)).toEqual(witchReading(dayBorn, { ...base, element: ["fire"], craft: ["dreams"], mood: ["romantic"] }));
  });

  it("blends two elements, every craft and every mood picked", () => {
    const w = witchReading(dayBorn, { ...base, element: ["water", "fire"], craft: ["herbs", "tarot", "candles"], mood: ["tired", "romantic"] });
    expect(w.title).toBe(`The ${dayBorn.bigThree.sun} Water & Fire Witch`);
    expect(w.blend).toMatch(/^You feel both water and fire\. Steam:/);
    expect(w.crafts.map((c) => c.name)).toEqual(["Green witch", "Card reader", "Candle witch"]);
    expect(w.now).toContain("Your well is low");
    expect(w.now).toContain("Your heart is open");
    expect(w.ritual).toHaveLength(5); // first step, three crafts, the words
    expect(w.ritual[4]).toMatch(/^Say them once, out loud: “I'm allowed to slow down\.” and “Show me/);
    expect(mainElement({ ...base, element: ["water", "fire"] })).toBe("water");
  });

  it("speaks about them with two elements too", () => {
    const w = witchReading(dayBorn, { ...base, element: ["air", "earth"] }, "Vip");
    expect(w.blend).toMatch(/^They feel both air and earth\./);
    expect(w.blend).toMatch(/Vip's chart/);
  });

  it("reads every dream theme picked, and the old-love ritual when one is", () => {
    const d = dreamReading(nightBorn, { ...base, dreams: "sometimes", dreamTheme: ["water", "ex", "flying"] })!;
    expect(d.themes.map((t) => t.label)).toEqual(["Water or the sea", "An old love", "Flying"]);
    expect(d.ritual).toMatch(/I keep the lesson/);
    expect(hasDreams({ ...base, dreams: "vivid", dreamTheme: [] })).toBe(false);
  });
});
