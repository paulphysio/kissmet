import { describe, expect, it } from "vitest";
import { cycleInfo, cycleLength } from "./cycle";

describe("cycle tracker", () => {
  it("needs at least one start date", () => {
    expect(cycleInfo([], "2026-12-18")).toBeNull();
  });
  it("uses 28 days until there is history", () => {
    const i = cycleInfo(["2026-12-10"], "2026-12-18")!;
    expect(i.length).toBe(28);
    expect(i.fromHistory).toBe(false);
    expect(i.day).toBe(9);
    expect(i.next).toBe("2027-01-07");
    expect(i.daysToNext).toBe(20);
  });
  it("averages real gaps and ignores odd ones", () => {
    expect(cycleLength(["2026-12-01", "2026-11-01", "2026-10-02"]).length).toBe(30);
    expect(cycleLength(["2026-12-01", "2026-06-01"]).fromHistory).toBe(false);
  });
  it("names the phase", () => {
    expect(cycleInfo(["2026-12-16"], "2026-12-18")!.phase).toBe("period");
    expect(cycleInfo(["2026-12-01"], "2026-12-15")!.phase).toBe("ovulation");
    expect(cycleInfo(["2026-12-01"], "2026-12-24")!.phase).toBe("luteal");
  });
  it("ignores future dates", () => {
    expect(cycleInfo(["2027-01-05"], "2026-12-18")).toBeNull();
  });
});
