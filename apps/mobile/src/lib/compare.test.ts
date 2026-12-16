import { describe, expect, it } from "vitest";
import type { Person } from "@kissmet/engine";
import { comparePeople } from "./compare";

const me: Person = { name: "Nerdy", birth: { date: "2000-12-07", tz: "Africa/Lagos", lat: 6.52, lon: 3.38 } };
const a: Person = { name: "Vip", birth: { date: "1987-08-19", time: "11:00", tz: "Asia/Kolkata", lat: 28.61, lon: 77.21 } };
const b: Person = { name: "Tide", birth: { date: "1997-11-02", time: "22:10", tz: "Asia/Kolkata", lat: 12.97, lon: 77.59 } };
const c: Person = { name: "Ember", birth: { date: "1999-03-21", time: "07:45", tz: "Africa/Lagos", lat: 6.52, lon: 3.38 } };

describe("compare", () => {
  it("scores two or three people on every row", () => {
    for (const others of [[a, b], [a, b, c]]) {
      const r = comparePeople(me, others);
      expect(r.people.map((p) => p.name)).toEqual(others.map((o) => o.name));
      expect(r.rows[0].key).toBe("overall");
      expect(r.rows.length).toBe(10);
      for (const row of r.rows) {
        expect(row.values).toHaveLength(others.length);
        for (const v of row.values) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(row.max);
        }
        for (const i of row.best) expect(row.values[i]).toBe(Math.max(...row.values));
      }
      expect(r.lines.length).toBeGreaterThan(1);
    }
  });

  it("marks no winner when everyone ties", () => {
    const r = comparePeople(me, [a, { ...a, name: "Vip2" }]);
    expect(r.rows.every((row) => row.best.length === 0)).toBe(true);
    expect(r.leader).toBeNull();
    expect(r.lines[0]).toMatch(/tied/);
  });

  it("names the leader only when they win the most rows outright", () => {
    const r = comparePeople(me, [a, b, c]);
    if (r.leader) {
      const i = r.people.findIndex((p) => p.name === r.leader);
      const wins = (j: number) => r.rows.filter((x) => x.best.length === 1 && x.best[0] === j).length;
      for (let j = 0; j < 3; j++) if (j !== i) expect(wins(i)).toBeGreaterThan(wins(j));
    }
  });

  it("needs two or three people", () => {
    expect(() => comparePeople(me, [a])).toThrow();
    expect(() => comparePeople(me, [a, b, c, a])).toThrow();
  });
});
