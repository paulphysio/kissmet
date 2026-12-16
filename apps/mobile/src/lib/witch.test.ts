import { describe, expect, it } from "vitest";
import { profile } from "@kissmet/engine";
import { DREAM_STEP, DREAM_THEME, dreamReading, hasDreams, QUESTIONS, witchReading, type QuizAnswers } from "./witch";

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
      expect(d.theme.meaning.length).toBeGreaterThan(30);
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
