// The sex & intimacy section. Shown only when both people have joined a
// private chat, are 18 or over, and both opted in. Non-explicit, and written
// around consent: it's about pace, comfort and how to talk, never a script.
import { elementOf, type Compatibility, type Element } from "@kissmet/engine";

export interface IntimacySection { title: string; text: string }
export interface IntimacyReport { lede: string; sections: IntimacySection[]; consent: string }

const PACE: Record<Element, string> = {
  fire: "warms up fast and likes spontaneity",
  earth: "likes to take it slow and build trust first",
  air: "needs to feel a mental spark before a physical one",
  water: "opens up when they feel emotionally safe",
};
const START: Record<Element, string> = {
  fire: "is often happy to make the first move, but needs to check the other is a clear yes",
  earth: "shows interest through touch and time together rather than words",
  air: "flirts with words first: a message, a joke, a look",
  water: "hints rather than asks, and hopes to be noticed",
};
const SAFE: Record<Element, string> = {
  fire: "honesty and enthusiasm. Hesitation reads as rejection, so say what you want plainly",
  earth: "consistency, comfort and no rushing",
  air: "being able to talk about it, before and after, without awkwardness",
  water: "tenderness, privacy and knowing they can stop at any time without hurting you",
};

const el = (c: Compatibility["A"]["chart"], p: "Venus" | "Mars" | "Moon"): Element | null =>
  c.lon[p] === undefined ? null : elementOf(c.lon[p]!);

export function intimacy(c: Compatibility): IntimacyReport {
  const A = c.A.name, B = c.B.name;
  const vA = el(c.A.chart, "Venus") ?? "earth", vB = el(c.B.chart, "Venus") ?? "earth";
  const mA = el(c.A.chart, "Mars") ?? "fire", mB = el(c.B.chart, "Mars") ?? "fire";
  const moA = el(c.A.chart, "Moon") ?? "water", moB = el(c.B.chart, "Moon") ?? "water";
  const sameSpeed = (vA === "fire" || vA === "air") === (vB === "fire" || vB === "air");
  const chem = c.readings.chemistry;

  return {
    lede: chem >= 70
      ? `The pull between ${A} and ${B} is strong. That makes talking about pace more important, not less.`
      : chem >= 50
        ? `${A} and ${B} have real warmth that grows with trust. Let it build.`
        : `For ${A} and ${B}, closeness grows from friendship and feeling safe. That’s a good foundation, not a lack.`,
    sections: [
      { title: "Pace", text: sameSpeed
          ? `You two tend to move at a similar speed: ${A} ${PACE[vA]}, and ${B} ${PACE[vB]}. Still check in. Similar isn’t the same.`
          : `You may want different speeds. ${A} ${PACE[vA]}; ${B} ${PACE[vB]}. Go at the pace of whoever wants to go slower.` },
      { title: "Who reaches first", text: `${A} ${START[mA]}. ${B} ${START[mB]}. Either way, interest isn’t consent: ask, and make “not tonight” easy to say.` },
      { title: "What helps each of you feel safe", text: `${A}: ${SAFE[moA]}. ${B}: ${SAFE[moB]}.` },
      { title: "Something to talk about", text: "Before things get physical, each of you finish this sentence: “I feel most comfortable when…”. Then: “Something I’m not ready for yet is…”. No debate, just listen." },
    ],
    consent: "Consent is a clear, freely given yes, for each thing, every time, and either of you can change your mind at any point. If something feels off, stop and talk. Nothing in a chart overrides what a real person tells you.",
  };
}
