import { describe, expect, it } from "vitest";
import { compatibility, type Aspect, type Person } from "@kissmet/engine";
import { aspectMeaning, aspectTitle, closeness, overlayText, placement, POINTS } from "./synastry";

const a: Person = { name: "Vip", birth: { date: "1987-08-19", time: "11:00", tz: "Asia/Kolkata", lat: 28.61, lon: 77.21 } };
const b: Person = { name: "Tide", birth: { date: "1997-11-02", time: "22:10", tz: "Asia/Kolkata", lat: 12.97, lon: 77.59 } };

const asp = (x: Partial<Aspect>): Aspect => ({ a: "Venus", b: "Mars", aspect: "trine", orb: 1.5, strength: 0.8, tone: 1, ...x });

describe("synastry wording", () => {
  it("names the right person in an ordered pair", () => {
    // Vip's Venus and Tide's Mars: Tide wants what Vip finds lovely.
    expect(aspectMeaning(asp({}), "Vip", "Tide")).toBe("Easy, natural attraction: Tide wants exactly what Vip finds lovely.");
    // Flipped: Vip's Mars and Tide's Venus.
    expect(aspectMeaning(asp({ a: "Mars", b: "Venus" }), "Vip", "Tide")).toBe("Easy, natural attraction: Vip wants exactly what Tide finds lovely.");
    expect(aspectTitle(asp({}), "Vip", "Tide")).toBe("Vip's Venus flows with Tide's Mars");
  });

  it("speaks of Saturn as weight when tense and steadiness when easy", () => {
    expect(aspectMeaning(asp({ a: "Saturn", b: "Moon", aspect: "square", tone: -1 }), "Vip", "Tide")).toMatch(/^Vip can feel like a weight on Tide's feelings/);
    expect(aspectMeaning(asp({ a: "Moon", b: "Saturn" }), "Vip", "Tide")).toMatch(/^Tide brings steadiness to Vip's feelings/);
  });

  it("rates closeness from the orb", () => {
    expect(closeness(asp({ orb: 0.4 }))).toBe("exact");
    expect(closeness(asp({ orb: 3, strength: 0.6 }))).toBe("strong");
    expect(closeness(asp({ orb: 5, strength: 0.2 }))).toBe("light");
  });

  it("writes overlays with both names", () => {
    const o = overlayText({ planet: "Venus", owner: "A", house: 7 }, "Vip", "Tide");
    expect(o.title).toBe("Vip's Venus brings sweetness to Tide's partnership");
    expect(o.meaning).toBe("Tide sees Vip as a partner. One of the classic marriage placements.");
  });

  it("gives every link and overlay real text across many pairs", () => {
    let links = 0;
    for (let i = 0; i < 60; i++) {
      const y1 = 1960 + ((i * 7) % 45), y2 = 1965 + ((i * 11) % 40);
      const p1: Person = { name: "One", birth: { date: `${y1}-0${1 + (i % 9)}-1${i % 10}`, time: `${String(i % 24).padStart(2, "0")}:30`, tz: "Africa/Lagos", lat: 6.5, lon: 3.4 } };
      const p2: Person = { name: "Two", birth: { date: `${y2}-1${i % 3}-2${i % 8}`, time: i % 4 ? "08:15" : undefined, tz: "Europe/London", lat: 51.5, lon: -0.1 } };
      const c = compatibility(p1, p2);
      for (const x of c.systems.western.aspects) {
        const t = aspectMeaning(x, "One", "Two") + aspectTitle(x, "One", "Two");
        expect(t).not.toMatch(/undefined|NaN/);
        expect(t).toMatch(/One|Two|You|you|They|Alike|Shared|Same|Your|Talking|Different|Competing|Hot|Easy|Two strong/);
        links++;
      }
      for (const o of c.systems.western.overlays) {
        const { title, meaning } = overlayText(o, "One", "Two");
        expect(title + meaning).not.toMatch(/undefined|NaN/);
      }
    }
    expect(links).toBeGreaterThan(300);
  });

  it("places every point of a timed chart", () => {
    const c = compatibility(a, b);
    for (const p of POINTS) expect(placement(c.A.chart, p)).toMatch(/^[A-Z][a-z]+ \d{1,2}°$/);
  });
});
