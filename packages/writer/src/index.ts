// Turns engine output into report text and daily notifications with Claude Haiku 5.5.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { DailyFacts, Digest } from "@kissmet/engine";
import { CHAT_TASK, FACE_TASK, INTIMACY_TASK, NOTIFICATION_TASK, PALM_TASK, REPORT_TASK, VOICE } from "./voice";

export const MODEL = "claude-haiku-5-5";

const Scenario = z.object({
  area: z.enum(["communication", "conflict", "dates", "stress", "longTerm", "romanceStyle"]),
  whatHappens: z.string(),
  whatToDo: z.string(),
});

const ReportBase = z.object({
  headline: z.string(),
  summary: z.string(),
  readingLines: z.object({
    luckyCharm: z.string(),
    marriagePotential: z.string(),
    soulmate: z.string(),
    chemistry: z.string(),
    karmicBond: z.string(),
  }),
  systems: z.object({
    western: z.string(),
    vedic: z.string(),
    bazi: z.string(),
    numerology: z.string(),
    bloodGroup: z.string(),
  }),
  scenarios: z.array(Scenario),
  practicalTip: z.string(),
  shareLine: z.string(),
});

const Intimacy = z.object({
  initiation: z.string(),
  pace: z.string(),
  whatWorks: z.string(),
  whatDoesnt: z.string(),
  afterConflict: z.string(),
  longTerm: z.string(),
});
const ReportWithIntimacy = ReportBase.extend({ intimacy: Intimacy });

export type Report = z.infer<typeof ReportBase> & { intimacy?: z.infer<typeof Intimacy> };

export class WriterRefusal extends Error {}

export interface WriterOptions {
  client?: Anthropic;
}

function client(opts?: WriterOptions) {
  return opts?.client ?? new Anthropic();
}

const system = [{ type: "text" as const, text: VOICE, cache_control: { type: "ephemeral" as const } }];

/**
 * Full report for a pair. `intimacy` must only be true when both people are on
 * Kissmet, have connected with each other and both opted in.
 */
export async function writeReport(
  digest: Digest,
  opts: WriterOptions & { intimacy?: boolean } = {},
): Promise<Report> {
  const withIntimacy = opts.intimacy === true;
  const task = withIntimacy ? `${REPORT_TASK}\n\n${INTIMACY_TASK}` : REPORT_TASK;
  const response = await client(opts).messages.parse({
    model: MODEL,
    max_tokens: 8000,
    system,
    output_config: {
      effort: "medium",
      format: zodOutputFormat(withIntimacy ? ReportWithIntimacy : ReportBase),
    },
    messages: [{ role: "user", content: `${task}\n\n<digest>\n${JSON.stringify(digest)}\n</digest>` }],
  });
  if (response.stop_reason === "refusal") throw new WriterRefusal("Model declined to write this report");
  if (!response.parsed_output) throw new Error(`Report could not be parsed (stop_reason: ${response.stop_reason})`);
  return response.parsed_output as Report;
}

const Notification = z.object({ text: z.string() });
export const MAX_NOTIFICATION_CHARS = 160;

/** One daily task notification about `digest.names.B`, for reader `digest.names.A`. */
export async function writeNotification(
  digest: Digest,
  today: DailyFacts,
  opts: WriterOptions = {},
): Promise<string> {
  const content = `${NOTIFICATION_TASK}\n\nReader: ${digest.names.A}. Match: ${digest.names.B}.\n<digest>\n${JSON.stringify({ readings: digest.readings, themes: digest.themes, bigThree: digest.bigThree })}\n</digest>\n<today>\n${JSON.stringify({ date: today.date, mood: today.mood, talkWindow: today.talkWindow.label, facts: today.facts })}\n</today>`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await client(opts).messages.parse({
      model: MODEL,
      max_tokens: 1000,
      system,
      output_config: { effort: "low", format: zodOutputFormat(Notification) },
      messages: [{ role: "user", content: attempt === 0 ? content : `${content}\n\nYour last draft was too long. Stay under 140 characters.` }],
    });
    if (response.stop_reason === "refusal") throw new WriterRefusal("Model declined to write this notification");
    const text = response.parsed_output?.text.trim();
    if (text && text.length <= MAX_NOTIFICATION_CHARS) return text;
  }
  throw new Error("Notification stayed over the length limit after a retry");
}

const Answer = z.object({ verdict: z.string(), bullets: z.array(z.string()), tip: z.string() });
export type Answer = z.infer<typeof Answer>;
export const MAX_QUESTION_CHARS = 300;

/** Answers one reader question about the match, in the same shape as the app's free answers. */
export async function answerQuestion(
  digest: Digest,
  today: DailyFacts,
  question: string,
  history: { q: string; a: string }[] = [],
  opts: WriterOptions = {},
): Promise<Answer> {
  const q = question.trim().slice(0, MAX_QUESTION_CHARS);
  if (!q) throw new Error("Empty question");
  const earlier = history.slice(-3).map((h) => `Q: ${h.q.slice(0, MAX_QUESTION_CHARS)}\nA: ${h.a.slice(0, 600)}`).join("\n\n");
  const content = [
    CHAT_TASK,
    `Reader: ${digest.names.A}. Match: ${digest.names.B}.`,
    `<digest>\n${JSON.stringify(digest)}\n</digest>`,
    `<today>\n${JSON.stringify({ date: today.date, mood: today.mood, talkWindow: today.talkWindow.label, facts: today.facts })}\n</today>`,
    earlier && `<earlier>\n${earlier}\n</earlier>`,
    `<question>\n${q}\n</question>`,
  ].filter(Boolean).join("\n\n");
  const response = await client(opts).messages.parse({
    model: MODEL,
    max_tokens: 1500,
    system,
    output_config: { effort: "low", format: zodOutputFormat(Answer) },
    messages: [{ role: "user", content }],
  });
  if (response.stop_reason === "refusal") throw new WriterRefusal("Model declined to answer");
  if (!response.parsed_output) throw new Error(`Answer could not be parsed (stop_reason: ${response.stop_reason})`);
  const a = response.parsed_output;
  return { verdict: a.verdict.trim(), bullets: a.bullets.slice(0, 4).map((b) => b.trim()), tip: a.tip.trim() };
}

const PalmLine = z.object({ seen: z.string(), meaning: z.string() });
const PalmOut = z.object({
  isPalm: z.boolean(),
  shape: z.enum(["earth", "air", "fire", "water"]),
  heart: PalmLine, head: PalmLine, life: PalmLine, fate: PalmLine,
  verdict: z.string(),
  tip: z.string(),
});
export type PalmReading = Omit<z.infer<typeof PalmOut>, "isPalm">;
export class NotAPalm extends Error {}
export type PalmMediaType = "image/jpeg" | "image/png" | "image/webp";
/** Largest base64 image accepted (about 1.1 MB of image data). */
export const MAX_PALM_BASE64 = 1_500_000;

/** Sends one image with a task and returns the parsed output. */
async function readImage<T extends z.ZodType>(
  schema: T, task: string, imageBase64: string, mediaType: PalmMediaType, name: string, opts: WriterOptions,
): Promise<z.infer<T>> {
  if (!imageBase64 || imageBase64.length > MAX_PALM_BASE64) throw new Error("Image missing or too large");
  const response = await client(opts).messages.parse({
    model: MODEL,
    max_tokens: 2000,
    system,
    output_config: { effort: "low", format: zodOutputFormat(schema) },
    messages: [{
      role: "user",
      content: [
        { type: "image", source: { type: "base64", media_type: mediaType, data: imageBase64 } },
        { type: "text", text: `${task}\n\nThe reader's name is ${name.trim().slice(0, 20) || "the reader"}.` },
      ],
    }],
  });
  if (response.stop_reason === "refusal") throw new WriterRefusal("Model declined to read this image");
  const out = response.parsed_output;
  if (!out) throw new Error(`Image reading could not be parsed (stop_reason: ${response.stop_reason})`);
  return out as z.infer<T>;
}

/** Reads a palm photo. Throws NotAPalm when the image isn't a clear open palm. */
export async function readPalm(
  imageBase64: string,
  mediaType: PalmMediaType,
  name: string,
  opts: WriterOptions = {},
): Promise<PalmReading> {
  const { isPalm, ...reading } = await readImage(PalmOut, PALM_TASK, imageBase64, mediaType, name, opts);
  if (!isPalm) throw new NotAPalm("Not a clear palm");
  return reading;
}

const FaceFeature = z.object({ seen: z.string(), meaning: z.string() });
const FaceOut = z.object({
  isFace: z.boolean(),
  element: z.enum(["wood", "fire", "earth", "metal", "water"]),
  shape: FaceFeature, brows: FaceFeature, eyes: FaceFeature, nose: FaceFeature, lips: FaceFeature,
  verdict: z.string(),
  tip: z.string(),
});
export type FaceReading = Omit<z.infer<typeof FaceOut>, "isFace">;
export class NotAFace extends Error {}

/** Reads the reader's own selfie with Chinese face reading. Throws NotAFace for anything that isn't one clear adult face. */
export async function readFace(
  imageBase64: string,
  mediaType: PalmMediaType,
  name: string,
  opts: WriterOptions = {},
): Promise<FaceReading> {
  const { isFace, ...reading } = await readImage(FaceOut, FACE_TASK, imageBase64, mediaType, name, opts);
  if (!isFace) throw new NotAFace("Not one clear face");
  return reading;
}
