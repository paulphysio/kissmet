import { describe, expect, it } from "vitest";
import { cookieNotes, localDate } from "./dailyNote";
import { MOOD } from "./moods";

const me = { name: "Vip", birth: { date: "1987-08-19", time: "11:00", tz: "Asia/Kolkata", lat: 28.61, lon: 77.21 } };
const tide = { name: "Tide", birth: { date: "1993-01-01", time: "22:15", tz: "Africa/Lagos", lat: 6.45, lon: 3.39 } };

describe("daily notifications", () => {
  it("makes two weeks of fortunes at the chosen hour, all in the future", () => {
    const now = new Date(2026, 11, 18, 10, 30);
    const notes = cookieNotes(me, "Asia/Kolkata", { days: 14, hour: 9, now });
    expect(notes).toHaveLength(14);
    expect(notes[0].date).toBe("2026-12-19"); // 9am today has already passed
    expect(notes.every((n) => n.at > now && n.at.getHours() === 9)).toBe(true);
    expect(new Set(notes.map((n) => n.date)).size).toBe(14);
  });

  it("includes today when the hour is still ahead", () => {
    const now = new Date(2026, 11, 18, 7, 0);
    expect(cookieNotes(me, "Asia/Kolkata", { days: 3, hour: 19, now })[0].date).toBe(localDate(now));
  });

  it("gives the lucky colour and time, a tip, and fits the push server's limits", () => {
    for (const n of cookieNotes(me, "Asia/Kolkata", { days: 14, now: new Date(2026, 11, 18, 7, 0), them: tide })) {
      expect(n.title).toMatch(/^🥠 Lucky [a-z ]+ · \d+(am|pm)–\d+(am|pm)$/);
      expect(n.title.length).toBeLessThanOrEqual(80);
      expect(n.body.length).toBeLessThanOrEqual(300);
      expect(Object.values(MOOD).some((m) => n.body.endsWith(`Tide: ${m}`))).toBe(true);
      // Never birth details.
      expect(n.title + n.body).not.toMatch(/1987|1993|Lagos|Kolkata|22:15|11:00/);
    }
  });

  it("leaves out the person line when you follow no one", () => {
    const [n] = cookieNotes(me, "Asia/Kolkata", { days: 1, now: new Date(2026, 11, 18, 7, 0) });
    expect(n.body).not.toContain("Tide");
  });
});
