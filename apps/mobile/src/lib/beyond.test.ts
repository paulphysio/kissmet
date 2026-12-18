import { describe, expect, it } from "vitest";
import { beyond, findProfile, latestTarotAbout } from "./beyond";
import { guidedReading } from "./palm";
import { guidedFaceReading } from "./face";
import { encodeCards, MAJOR } from "./tarot";
import type { SavedProfile } from "./profiles";

const palm = (palmShape: "square" | "long", fingers: "short" | "long") => ({
  reading: guidedReading({ palm: palmShape, fingers, heart: "index", head: "gentle", life: "wide", fate: "clear" }),
  source: "guided" as const, taken: "2026-12-01",
});
const face = (shape: string) => ({ reading: guidedFaceReading({ shape }), source: "guided" as const, taken: "2026-12-01" });

describe("beyond the stars", () => {
  it("leaves the score alone with no readings", () => {
    const b = beyond({ A: "Vee", B: "Tide", stars: 65 });
    expect(b.blended).toBe(65);
    expect(b.used).toBe(0);
    expect(b.parts.every((p) => p.missing)).toBe(true);
  });

  it("needs both palms before hands count", () => {
    const b = beyond({ A: "Vee", B: "Tide", stars: 65, palmA: palm("square", "short") });
    expect(b.used).toBe(0);
    expect(b.parts[0].missing).toContain("Tide's palm");
  });

  it("matching hands lift the match, clashing hands lower it, by at most 10%", () => {
    const same = beyond({ A: "Vee", B: "Tide", stars: 60, palmA: palm("square", "short"), palmB: palm("square", "short") });
    const clash = beyond({ A: "Vee", B: "Tide", stars: 60, palmA: palm("long", "short"), palmB: palm("long", "long") });
    expect(same.blended).toBeGreaterThan(60);
    expect(clash.blended).toBeLessThan(60);
    expect(Math.abs(same.blended - 60)).toBeLessThanOrEqual(5);
  });

  it("all three readings count for 30% together", () => {
    const b = beyond({
      A: "Vee", B: "Tide", stars: 50,
      palmA: palm("square", "short"), palmB: palm("square", "short"),
      faceA: face("round"), faceB: face("round"),
      tarot: { spread: { id: "yesno", name: "Yes or no", glyph: "", blurb: "", ask: "", positions: [{ label: "", hint: "" }] }, cards: [{ card: MAJOR.find((c) => c.lean === "yes")!, reversed: false }], at: new Date().toISOString() },
    });
    expect(b.used).toBe(3);
    const avg = b.parts.reduce((s, p) => s + (p.score ?? 0), 0) / 3;
    expect(b.blended).toBe(Math.round(50 * 0.7 + avg * 0.3));
  });

  it("finds the right saved profile and tarot reading", () => {
    const ps = [
      { id: "1", isMe: true, updated: 1, draft: { name: "Vee", date: "1995-04-12" } },
      { id: "2", isMe: false, updated: 1, draft: { name: "tide", date: "1993-01-01" } },
    ] as unknown as SavedProfile[];
    expect(findProfile(ps, "Tide", "1993-01-01")?.id).toBe("2");
    const now = Date.parse("2026-12-18T12:00:00Z");
    const cards = encodeCards([{ card: MAJOR[0], reversed: false }, { card: MAJOR[1], reversed: true }, { card: MAJOR[2], reversed: false }]);
    const items = [
      { spread: "bond", them: "Someone", cards, at: "2026-12-17T00:00:00Z" },
      { spread: "bond", them: "TIDE", cards, at: "2026-12-10T00:00:00Z" },
      { spread: "bond", them: "Tide", cards, at: "2026-12-01T00:00:00Z" },
    ];
    expect(latestTarotAbout(items, "Tide", now)?.at).toBe("2026-12-10T00:00:00Z");
    expect(latestTarotAbout([{ ...items[1], at: "2026-10-01T00:00:00Z" }], "Tide", now)).toBeUndefined();
  });
});
