// What goes on a shareable match card: codenames, the score, the verdict, one
// blunt line and the three best readings. Never birth dates, times or places.
import type { Compatibility, ReadingName } from "@kissmet/engine";
import { showUp } from "./showUp";
import { verdict } from "./theme";

export const SITE = "kissmet.expo.app";
/** The card is 4:5, the shape Instagram and WhatsApp show without cropping. */
export const CARD_W = 1080;
export const CARD_H = 1350;

const READING_LABEL: Record<ReadingName, string> = {
  chemistry: "Chemistry", soulmate: "Soulmate", marriagePotential: "Marriage",
  karmicBond: "Karmic bond", luckyCharm: "Lucky charm",
};

export interface CardData {
  A: string;
  B: string;
  score: number;
  verdict: string;
  line: string;
  stats: { label: string; value: number }[];
}

export function cardData(c: Compatibility): CardData {
  const stats = (Object.entries(c.readings) as [ReadingName, number][])
    .sort((x, y) => y[1] - x[1])
    .slice(0, 3)
    .map(([k, v]) => ({ label: READING_LABEL[k], value: v }));
  return { A: c.A.name, B: c.B.name, score: c.overall, verdict: verdict(c.overall), line: showUp(c).headline, stats };
}

/** The text that goes with the image when it's shared. */
export const caption = (d: CardData) =>
  `${d.A} + ${d.B}: ${d.score}/100, ${d.verdict.toLowerCase()}. ${d.line} Read yours at https://${SITE}`;

export const fileName = (d: CardData) =>
  `kissmet-${`${d.A}-${d.B}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "match"}.png`;

/** Splits text into lines that fit `max` by a measuring function. Used by the web canvas. */
export function wrap(text: string, max: number, measure: (s: string) => number, maxLines = 3): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const word of text.split(/\s+/)) {
    const next = cur ? `${cur} ${word}` : word;
    if (measure(next) <= max || !cur) cur = next;
    else { lines.push(cur); cur = word; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = kept[maxLines - 1].replace(/[\s,.;:]*\S*$/, "") + "…";
    return kept;
  }
  return lines;
}
