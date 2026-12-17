import { describe, expect, it } from "vitest";
import { compatibility, elementOf, type Person } from "@kissmet/engine";
import { showUp } from "./showUp";

const a: Person = { name: "Vip", birth: { date: "1987-08-19", time: "11:00", tz: "Asia/Kolkata", lat: 28.61, lon: 77.21 } };
const b: Person = { name: "Tide", birth: { date: "1997-11-02", time: "22:10", tz: "Asia/Kolkata", lat: 12.97, lon: 77.59 } };

describe("how you two show up", () => {
  it("covers six areas with a story, links and advice for each person", () => {
    const r = showUp(compatibility(a, b));
    expect(r.areas.map((x) => x.id)).toEqual(["communication", "conflict", "dates", "stress", "longTerm", "romance"]);
    for (const x of r.areas) {
      expect(x.story.length).toBeGreaterThan(0);
      expect(x.todo.length).toBeGreaterThan(0);
      // Either one line for both of you, or one line each, by name.
      const who = x.todo.map((t) => t.who);
      expect(who.every((w) => w === "Both") || (who.includes("Vip") && who.includes("Tide"))).toBe(true);
    }
    expect(r.areas.map((x) => x.id)).toContain(r.easiest);
    expect(r.areas.map((x) => x.id)).toContain(r.hardest);
  });

  it("aims each piece of advice at the other person's chart", () => {
    const c = compatibility(a, b);
    const r = showUp(c);
    const comm = r.areas.find((x) => x.id === "communication")!;
    // Vip's advice is about reaching Tide, so it follows Tide's Mercury element.
    const vipMercury = elementOf(c.A.chart.lon.Mercury!), tideMercury = elementOf(c.B.chart.lon.Mercury!);
    const hint = { fire: "get to the point", earth: "be concrete", air: "stay curious", water: "mind your tone" }[tideMercury];
    expect(comm.todo[0].who).toBe(vipMercury === tideMercury ? "Both" : "Vip");
    expect(comm.todo[0].text).toContain(vipMercury === tideMercury ? `When you talk to each other, ${hint}` : `When you talk to Tide, ${hint}`);
  });

  it("is the same every time for the same pair", () => {
    expect(showUp(compatibility(a, b))).toEqual(showUp(compatibility(a, b)));
  });

  it("writes clean text for many pairs, with and without birth times", () => {
    for (let i = 0; i < 80; i++) {
      const p1: Person = { name: "One", birth: { date: `${1960 + ((i * 7) % 45)}-0${1 + (i % 9)}-1${i % 10}`, time: i % 3 ? `${String(i % 24).padStart(2, "0")}:30` : undefined, tz: "Africa/Lagos", lat: 6.5, lon: 3.4 } };
      const p2: Person = { name: "Two", birth: { date: `${1965 + ((i * 11) % 40)}-1${i % 3}-2${i % 8}`, time: i % 4 ? "08:15" : undefined, tz: "Europe/London", lat: 51.5, lon: -0.1 } };
      const r = showUp(compatibility(p1, p2));
      const all = [r.headline, ...r.areas.flatMap((x) => [...x.story, ...x.links, ...x.todo.map((t) => t.who + t.text)])].join(" ");
      expect(all).not.toMatch(/undefined|NaN|\.\./);
      for (const x of r.areas) {
        expect(x.score).toBeGreaterThanOrEqual(0);
        expect(x.score).toBeLessThanOrEqual(100);
        for (const s of x.story) expect(s).toMatch(/^[A-Z"]/);
      }
    }
  });
});
