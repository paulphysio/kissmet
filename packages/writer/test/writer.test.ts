// Writer logic tests with a fake client: no network, no API key.
import { describe, expect, it } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";
import { compatibility, dailyFacts, digest } from "@kissmet/engine";
import { answerQuestion, MODEL, NotAFace, NotAPalm, readFace, readPalm, WriterRefusal, writeNotification, writeReport } from "../src/index";

const d = digest(compatibility(
  { name: "Ember", birth: { date: "1999-03-21", time: "07:45", tz: "Africa/Lagos", lat: 6.52, lon: 3.38 } },
  { name: "Tide", birth: { date: "1997-11-02", time: "22:10", tz: "Asia/Kolkata", lat: 12.97, lon: 77.59 } },
));
const today = dailyFacts(compatibility(
  { name: "Ember", birth: { date: "1999-03-21", tz: "Africa/Lagos" } },
  { name: "Tide", birth: { date: "1997-11-02", tz: "Asia/Kolkata" } },
).B.chart, "2026-12-16", "Africa/Lagos");

function fake(responses: object[]) {
  const calls: any[] = [];
  const client = { messages: { parse: async (req: any) => { calls.push(req); return responses[calls.length - 1]; } } };
  return { client: client as unknown as Anthropic, calls };
}

describe("writeReport", () => {
  it("uses Haiku 5.5, sends the digest and leaves intimacy out by default", async () => {
    const { client, calls } = fake([{ stop_reason: "end_turn", parsed_output: { headline: "h" } }]);
    await writeReport(d, { client });
    expect(calls[0].model).toBe(MODEL);
    expect(calls[0].messages[0].content).toContain('"Ember"');
    expect(calls[0].messages[0].content).not.toContain("intimacy reading");
    expect(JSON.stringify(calls[0].output_config.format)).not.toContain("afterConflict");
  });
  it("adds the intimacy section only when asked", async () => {
    const { client, calls } = fake([{ stop_reason: "end_turn", parsed_output: { headline: "h" } }]);
    await writeReport(d, { client, intimacy: true });
    expect(JSON.stringify(calls[0].output_config.format)).toContain("afterConflict");
  });
  it("surfaces refusals as WriterRefusal", async () => {
    const { client } = fake([{ stop_reason: "refusal", parsed_output: null }]);
    await expect(writeReport(d, { client })).rejects.toBeInstanceOf(WriterRefusal);
  });
});

describe("writeNotification", () => {
  it("retries once when the text is too long", async () => {
    const { client, calls } = fake([
      { stop_reason: "end_turn", parsed_output: { text: "x".repeat(300) } },
      { stop_reason: "end_turn", parsed_output: { text: "Text Tide after 8pm. Keep it short." } },
    ]);
    expect(await writeNotification(d, today, { client })).toBe("Text Tide after 8pm. Keep it short.");
    expect(calls).toHaveLength(2);
    expect(calls[1].messages[0].content).toContain("too long");
  });
  it("never sends cycle or health data to the model", async () => {
    const { client, calls } = fake([{ stop_reason: "end_turn", parsed_output: { text: "ok" } }]);
    await writeNotification(d, today, { client });
    expect(calls[0].messages[0].content).not.toMatch(/cycle|period|luteal/i);
  });
});

describe("answerQuestion", () => {
  it("sends the question, digest and today, capped in length", async () => {
    const { client, calls } = fake([{ stop_reason: "end_turn", parsed_output: { verdict: " Mostly calm. ", bullets: ["a", "b", "c", "d", "e"], tip: "Ask." } }]);
    const a = await answerQuestion(d, today, `Will Tide cause trouble? ${"x".repeat(500)}`, [], { client });
    expect(a).toEqual({ verdict: "Mostly calm.", bullets: ["a", "b", "c", "d"], tip: "Ask." });
    const content: string = calls[0].messages[0].content;
    expect(calls[0].model).toBe(MODEL);
    expect(content).toContain("Will Tide cause trouble?");
    expect(content).toContain("<today>");
    expect(content.match(/x+/g)!.some((m) => m.length > 300)).toBe(false);
  });
  it("rejects empty questions and surfaces refusals", async () => {
    const { client } = fake([{ stop_reason: "refusal", parsed_output: null }]);
    await expect(answerQuestion(d, today, "   ", [], { client })).rejects.toThrow("Empty");
    await expect(answerQuestion(d, today, "hi", [], { client })).rejects.toBeInstanceOf(WriterRefusal);
  });
});

describe("readPalm", () => {
  const line = { seen: "s", meaning: "m" };
  const out = { isPalm: true, shape: "fire", heart: line, head: line, life: line, fate: line, verdict: "v", tip: "t" };
  it("sends the image first and returns the reading without isPalm", async () => {
    const { client, calls } = fake([{ stop_reason: "end_turn", parsed_output: out }]);
    const r = await readPalm("QUJD", "image/jpeg", "Ember", { client });
    expect(r).not.toHaveProperty("isPalm");
    expect(r.shape).toBe("fire");
    const content = calls[0].messages[0].content;
    expect(content[0]).toEqual({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: "QUJD" } });
    expect(content[1].text).toContain("Ember");
    expect(content[1].text).toContain("Never say anything about lifespan");
  });
  it("rejects non-palms, refusals and oversized images", async () => {
    await expect(readPalm("QUJD", "image/jpeg", "E", fake([{ stop_reason: "end_turn", parsed_output: { ...out, isPalm: false } }])))
      .rejects.toBeInstanceOf(NotAPalm);
    await expect(readPalm("QUJD", "image/jpeg", "E", fake([{ stop_reason: "refusal", parsed_output: null }])))
      .rejects.toBeInstanceOf(WriterRefusal);
    await expect(readPalm("x".repeat(1_500_001), "image/jpeg", "E", fake([]))).rejects.toThrow("too large");
  });
});

describe("readFace", () => {
  const f = { seen: "s", meaning: "m" };
  const out = { isFace: true, element: "water", shape: f, brows: f, eyes: f, nose: f, lips: f, verdict: "v", tip: "t" };
  it("sends the selfie with the face rules and drops isFace", async () => {
    const { client, calls } = fake([{ stop_reason: "end_turn", parsed_output: out }]);
    const r = await readFace("QUJD", "image/jpeg", "Ember", { client });
    expect(r).not.toHaveProperty("isFace");
    expect(r.element).toBe("water");
    const text: string = calls[0].messages[0].content[1].text;
    expect(text).toContain("Never comment on attractiveness");
    expect(text).toContain("Ember");
  });
  it("rejects non-faces and refusals", async () => {
    await expect(readFace("QUJD", "image/jpeg", "E", fake([{ stop_reason: "end_turn", parsed_output: { ...out, isFace: false } }])))
      .rejects.toBeInstanceOf(NotAFace);
    await expect(readFace("QUJD", "image/jpeg", "E", fake([{ stop_reason: "refusal", parsed_output: null }])))
      .rejects.toBeInstanceOf(WriterRefusal);
  });
});
