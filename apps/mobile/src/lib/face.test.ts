import { describe, expect, it } from "vitest";
import { FACE, FACE_QUESTIONS, guidedFaceReading, isFaceReading } from "./face";

const LOOKS = /\b(beautiful|pretty|ugly|attractive|handsome|cute|sexy|young|old|fat|thin face|skin|race|ethnic|gender)\b/i;

describe("face reading", () => {
  it("maps each face shape to its element", () => {
    const shapes = FACE_QUESTIONS[0].options;
    expect(shapes.map((o) => o.element)).toEqual(["wood", "fire", "earth", "metal", "water"]);
    // These names must match the outlines drawn in components/FaceDiagram.tsx.
    expect(shapes.map((o) => o.value)).toEqual(["long", "heart", "square", "oval", "round"]);
  });

  it("builds a full reading for every combination", () => {
    const vals = (k: string) => FACE_QUESTIONS.find((q) => q.key === k)!.options.map((o) => o.value);
    for (const shape of vals("shape")) for (const brows of vals("brows")) for (const eyes of vals("eyes")) for (const nose of vals("nose")) for (const lips of vals("lips")) {
      const r = guidedFaceReading({ shape, brows, eyes, nose, lips });
      expect(isFaceReading(r)).toBe(true);
    }
  });

  it("talks about personality, never looks", () => {
    for (const q of FACE_QUESTIONS) for (const o of q.options) expect(o.meaning).not.toMatch(LOOKS);
    for (const f of Object.values(FACE)) expect(`${f.about} ${f.tip}`).not.toMatch(LOOKS);
  });

  it("rejects malformed server readings", () => {
    expect(isFaceReading({ element: "wood" })).toBe(false);
    expect(isFaceReading(undefined)).toBe(false);
  });
});
