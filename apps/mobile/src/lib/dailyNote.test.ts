import { describe, expect, it } from "vitest";
import { dailyNotes, localDate } from "./dailyNote";
import { MOOD } from "./moods";

const tide = { name: "Tide", birth: { date: "1993-01-01", time: "22:15", tz: "Africa/Lagos", lat: 6.45, lon: 3.39 } };

describe("daily notes", () => {
  it("makes two weeks of notes at the chosen hour, all in the future", () => {
    const now = new Date(2026, 11, 18, 10, 30);
    const notes = dailyNotes(tide, "Africa/Lagos", { days: 14, hour: 9, now });
    expect(notes).toHaveLength(14);
    expect(notes[0].date).toBe("2026-12-19"); // 9am today has already passed
    expect(notes.every((n) => n.at > now && n.at.getHours() === 9)).toBe(true);
    expect(new Set(notes.map((n) => n.date)).size).toBe(14);
  });

  it("includes today when the hour is still ahead", () => {
    const now = new Date(2026, 11, 18, 7, 0);
    expect(dailyNotes(tide, "Africa/Lagos", { days: 3, hour: 19, now })[0].date).toBe(localDate(now));
  });

  it("says only the name, the mood and the best time, never birth details", () => {
    const [n] = dailyNotes(tide, "Africa/Lagos", { days: 1, now: new Date(2026, 11, 18, 7, 0) });
    expect(n.title).toBe("Today with Tide");
    expect(Object.values(MOOD).some((m) => n.body.startsWith(m))).toBe(true);
    expect(n.body).toContain("Best time to message:");
    expect(n.title + n.body).not.toMatch(/1993|Lagos|22:15/);
  });
});
