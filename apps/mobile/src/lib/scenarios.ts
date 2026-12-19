// Twelve real-life scenarios for a pair: what will likely happen and what to
// do. Each scenario reads the planet that rules it (Mercury for texting,
// Mars for fights, the Moon for making up and home), so it's specific to them.
import { elementOf, type Compatibility, type Element, type Point } from "@kissmet/engine";

const el = (c: Compatibility["A"]["chart"], p: Point, fallback: Point = "Sun"): Element =>
  elementOf(c.lon[p] ?? c.lon[fallback] ?? 0);

const FIRST: Record<Element, string> = { fire: "charming and a bit loud", earth: "reserved but solid", air: "chatty and curious", water: "shy at first, then warm" };
const SPEED: Record<Element, number> = { fire: 3, air: 3, water: 2, earth: 1 };
const CANCEL: Record<Element, string> = { fire: "react loudly, then let it go", earth: "say nothing and quietly keep score", air: "shrug and suggest another time", water: "feel it deeply and go quiet" };
const TRIGGER: Record<Element, string> = { fire: "feeling dismissed or controlled", earth: "broken promises and mess", air: "not being listened to", water: "feeling emotionally ignored" };
const REPAIR: Record<Element, string> = { fire: "apologises fast and wants to move on", earth: "needs time, then a practical gesture", air: "needs to talk it through", water: "needs reassurance and closeness" };
const MONEY: Record<Element, string> = { fire: "generous and impulsive", earth: "careful, a saver", air: "relaxed and inconsistent", water: "protective and emotional about money" };
const TRAVEL: Record<Element, string> = { fire: "adventure and a packed plan", earth: "comfort, good food and a schedule", air: "variety and places to explore", water: "quiet time and atmosphere" };
const STRESS: Record<Element, string> = { fire: "gets irritable and wants action", earth: "withdraws into routine and work", air: "overthinks and talks it round and round", water: "absorbs everything and gets moody" };
const JEALOUS: Record<Element, string> = { fire: "shows it loudly, then drops it", earth: "turns possessive and silent", air: "jokes about it, then goes cold", water: "feels it deeply and says nothing" };
const HOME: Record<Element, string> = { fire: "personal space and their own projects", earth: "a tidy, predictable home", air: "room to think and no rigid routine", water: "a safe, cosy nest" };

export interface Scenario { title: string; text: string }

export function scenarios(c: Compatibility): Scenario[] {
  const A = c.A.name, B = c.B.name, a = c.A.chart, b = c.B.chart;
  const sunA = el(a, "Sun"), sunB = el(b, "Sun");
  const merA = el(a, "Mercury"), merB = el(b, "Mercury");
  const marA = el(a, "Mars"), marB = el(b, "Mars");
  const moA = el(a, "Moon"), moB = el(b, "Moon");
  const veA = el(a, "Venus"), veB = el(b, "Venus");
  const juA = el(a, "Jupiter"), juB = el(b, "Jupiter");
  const firstA = el(a, "Ascendant"), firstB = el(b, "Ascendant");
  const chem = c.readings.chemistry;
  return [
    { title: "The first date", text: `${A} comes across ${FIRST[firstA]}. ${B} comes across ${FIRST[firstB]}. ${sunA === sunB ? "Same element: you'll feel you speak the same language." : "Different styles, so give it a second date before you decide."}` },
    { title: "Texting", text: SPEED[merA] > SPEED[merB]
      ? `${A} texts faster than ${B}. ${A}: don't read slower replies as disinterest.`
      : SPEED[merA] < SPEED[merB]
        ? `${B} texts faster than ${A}. ${A}: reply when you mean it, not because you feel pressured.`
        : "You text at a similar pace, so a long silence will actually mean something." },
    { title: "When plans get cancelled", text: `If ${B} cancels, ${A} will ${CANCEL[moA]}. If ${A} cancels, ${B} will ${CANCEL[moB]}. Whoever cancels: offer a new time in the same message.` },
    { title: "The first fight", text: marA === marB
      ? `It'll be about ${TRIGGER[marA]}, for both of you.`
      : `It'll likely be ${A}'s ${TRIGGER[marA]} against ${B}'s ${TRIGGER[marB]}.` },
    { title: "Making up", text: moA === moB
      ? `You repair the same way (${REPAIR[moA]}), so it should be quick.`
      : `${A} ${REPAIR[moA]}. ${B} ${REPAIR[moB]}. Say which one you need, or each of you will think the other doesn't care.` },
    { title: "Meeting friends and family", text: `${A} will be ${FIRST[sunA]}. ${B} will be ${FIRST[sunB]}. Brief each other on who's who beforehand.` },
    { title: "Money", text: `${A} is ${MONEY[veA]}. ${B} is ${MONEY[veB]}. ${veA === veB ? "You'll rarely disagree about spending." : "Agree one simple rule for shared spending early."}` },
    { title: "Travelling together", text: `${A} wants ${TRAVEL[juA]}. ${B} wants ${TRAVEL[juB]}. Plan one thing each.` },
    { title: "When one of you is stressed", text: `Under stress ${A} ${STRESS[moA]}. ${B} ${STRESS[moB]}. Don't take it personally.` },
    { title: "Jealousy", text: `When jealous, ${A} ${JEALOUS[veA]}. ${B} ${JEALOUS[veB]}. Ask directly instead of testing each other.` },
    { title: "Moving in", text: `${A} needs ${HOME[moA]}. ${B} needs ${HOME[moB]}. Agree the house rules before the boxes arrive.` },
    { title: "When the spark dips", text: chem >= 75
      ? "It won't stay down long: your chemistry is strong. Change the setting and it comes back."
      : chem >= 55
        ? "Expect it to dip every few months. Plan something new before it does."
        : "It may dip early. Talk about it directly instead of waiting." },
  ];
}
