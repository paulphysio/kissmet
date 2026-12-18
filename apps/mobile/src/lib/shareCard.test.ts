import { describe, expect, it } from "vitest";
import { compatibility, type Person } from "@kissmet/engine";
import { caption, cardData, fileName, wrap } from "./shareCard";

const a: Person = { name: "Vee", birth: { date: "1995-04-12", time: "07:30", tz: "Africa/Lagos", lat: 6.44, lon: 7.49 } };
const b: Person = { name: "Tide", birth: { date: "1993-01-01", time: "22:15", tz: "Africa/Lagos", lat: 6.45, lon: 3.39 } };

describe("share card", () => {
  it("carries codenames, score, verdict, one line and the three best readings", () => {
    const c = compatibility(a, b);
    const d = cardData(c);
    expect(d).toMatchObject({ A: "Vee", B: "Tide", score: c.overall });
    expect(d.line).toMatch(/^Vee and Tide /);
    expect(d.stats).toHaveLength(3);
    const best = Object.values(c.readings).sort((x, y) => y - x).slice(0, 3);
    expect(d.stats.map((x) => x.value)).toEqual(best);
  });

  it("never puts birth details on the card or in the caption", () => {
    const d = cardData(compatibility(a, b));
    const all = JSON.stringify(d) + caption(d);
    for (const secret of ["1995", "1993", "07:30", "22:15", "Enugu", "Lagos", "04-12", "01-01"]) expect(all).not.toContain(secret);
    expect(caption(d)).toMatch(/^Vee \+ Tide: \d+\/100, .+ Read yours at https:\/\/kissmet\.expo\.app$/);
  });

  it("makes a safe file name", () => {
    expect(fileName({ ...cardData(compatibility(a, b)), A: "Ember ✦", B: "Tide/2" })).toBe("kissmet-ember-tide-2.png");
    expect(fileName({ ...cardData(compatibility(a, b)), A: "✦", B: "☾" })).toBe("kissmet-match.png");
  });

  it("wraps text to a width and trims past the last line", () => {
    const measure = (s: string) => s.length * 10;
    expect(wrap("one two three four", 100, measure)).toEqual(["one two", "three four"]);
    const long = wrap("aa bb cc dd ee ff gg hh", 50, measure, 2);
    expect(long).toHaveLength(2);
    expect(long[1].endsWith("…")).toBe(true);
  });
});
