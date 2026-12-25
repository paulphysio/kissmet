// "Chart your higher self": the North Node (where the soul is heading), the
// South Node (what it already knows), Sun, Moon, Saturn and Jupiter, and the
// numerology numbers, woven into one reading. Deterministic: same birth, same words.
import { SIGNS, signOf, type Chart, type Sign } from "@kissmet/engine";
import { birthdayNumber, lifePath, maturity, nameNumbers, NUM } from "./numbers";

const sign = (lon: number | undefined): Sign => signOf(lon ?? 0);
const opposite = (s: Sign): Sign => SIGNS[(SIGNS.indexOf(s) + 6) % 12];

/** North Node sign: what to grow toward. South Node is the opposite sign. */
export const NODE: Record<Sign, { toward: string; release: string }> = {
  Aries: { toward: "Courage and self-trust. Your soul wants you to act on your own instincts, even before everyone agrees.", release: "Living for other people's approval and keeping the peace at any cost." },
  Taurus: { toward: "Peace, patience and your own values. Build something slow and real that is yours.", release: "Crisis, drama and merging so deeply with others that you lose yourself." },
  Gemini: { toward: "Curiosity and conversation. Ask questions, learn widely, and let other views in.", release: "Preaching one big truth and assuming you already know the answer." },
  Cancer: { toward: "Home, feeling and care. Let yourself need people and be needed.", release: "Chasing status and control while your inner life waits." },
  Leo: { toward: "Joy, creativity and being seen. Your heart is meant to shine, not hide in the group.", release: "Hiding behind the crowd, the cause or the team." },
  Virgo: { toward: "Service, craft and daily care. Small, practical acts are your spiritual path.", release: "Escaping into fantasy, victimhood or waiting to be rescued." },
  Libra: { toward: "Partnership and balance. Learn to share the stage and to hear the other side.", release: "Doing everything alone and fighting battles you could share." },
  Scorpio: { toward: "Depth, intimacy and transformation. Let things change you; let people truly in.", release: "Clinging to comfort, things and the safe, familiar route." },
  Sagittarius: { toward: "Faith, meaning and the big picture. Trust your gut and go further than feels safe.", release: "Endless details, second-guessing and gossip." },
  Capricorn: { toward: "Purpose, mastery and responsibility. Build a public life you are proud of.", release: "Hiding in family roles and letting moods steer your choices." },
  Aquarius: { toward: "Community and the future. Your gifts are meant for the many, not only for you.", release: "Needing to be the special one in the spotlight." },
  Pisces: { toward: "Surrender, compassion and spirit. Trust the flow and your intuition over the plan.", release: "Over-analysing, criticising and trying to control every detail." },
};

/** North Node house (whole sign), when the birth time is known. */
export const NODE_HOUSE: Record<number, string> = {
  1: "Your growth comes through stepping forward as yourself.",
  2: "Your growth comes through earning, owning and trusting your worth.",
  3: "Your growth comes through words, learning and your local world.",
  4: "Your growth comes through home, roots and family.",
  5: "Your growth comes through creating, playing and loving out loud.",
  6: "Your growth comes through work, health and daily rituals.",
  7: "Your growth comes through committed partnership.",
  8: "Your growth comes through shared resources, intimacy and letting go.",
  9: "Your growth comes through travel, study and belief.",
  10: "Your growth comes through career and public purpose.",
  11: "Your growth comes through friends, networks and causes.",
  12: "Your growth comes through solitude, spirit and quiet service.",
};

export const SUN: Record<Sign, string> = {
  Aries: "Your light is courage: you start what others only talk about.",
  Taurus: "Your light is steadiness: you make beauty and value last.",
  Gemini: "Your light is your mind: you connect ideas and people.",
  Cancer: "Your light is care: you make people feel at home.",
  Leo: "Your light is warmth: you lead from the heart.",
  Virgo: "Your light is devotion: you make things work, and work better.",
  Libra: "Your light is harmony: you bring fairness and grace.",
  Scorpio: "Your light is depth: you see what is hidden and transform it.",
  Sagittarius: "Your light is faith: you widen everyone's horizons.",
  Capricorn: "Your light is mastery: you build what endures.",
  Aquarius: "Your light is vision: you see the future before it arrives.",
  Pisces: "Your light is compassion: you feel the whole and heal it.",
};

export const MOON: Record<Sign, string> = {
  Aries: "Your soul feels safe when it can act freely.",
  Taurus: "Your soul feels safe with comfort, routine and touch.",
  Gemini: "Your soul feels safe when it can talk things through.",
  Cancer: "Your soul feels safe with family and belonging.",
  Leo: "Your soul feels safe when it is seen and appreciated.",
  Virgo: "Your soul feels safe when life is in order and useful.",
  Libra: "Your soul feels safe in calm, loving partnership.",
  Scorpio: "Your soul feels safe with trust and total honesty.",
  Sagittarius: "Your soul feels safe with space to roam and believe.",
  Capricorn: "Your soul feels safe when it has a plan and some control.",
  Aquarius: "Your soul feels safe with freedom and like-minded friends.",
  Pisces: "Your soul feels safe in quiet, music, water and dreams.",
};

export const SATURN: Record<Sign, string> = {
  Aries: "Your great lesson is patience with your own fire, and leading without forcing.",
  Taurus: "Your great lesson is security: trusting you will have enough.",
  Gemini: "Your great lesson is focus: saying fewer things that matter more.",
  Cancer: "Your great lesson is emotional safety: building the home you needed.",
  Leo: "Your great lesson is self-worth: shining without needing applause.",
  Virgo: "Your great lesson is enough-ness: done is better than perfect.",
  Libra: "Your great lesson is fair commitment: partnership without losing yourself.",
  Scorpio: "Your great lesson is trust: letting go of control and old wounds.",
  Sagittarius: "Your great lesson is earned belief: wisdom from experience, not slogans.",
  Capricorn: "Your great lesson is authority: owning your success and your limits.",
  Aquarius: "Your great lesson is belonging: being different and still connected.",
  Pisces: "Your great lesson is boundaries: compassion that does not drown you.",
};

export const JUPITER: Record<Sign, string> = {
  Aries: "Luck finds you when you go first and act boldly.",
  Taurus: "Luck finds you through patience, property and the long game.",
  Gemini: "Luck finds you through writing, talking, deals and connections.",
  Cancer: "Luck finds you through family, food, home and caring work.",
  Leo: "Luck finds you when you create, perform and take centre stage.",
  Virgo: "Luck finds you through skill, health and being useful.",
  Libra: "Luck finds you through partners, design and diplomacy.",
  Scorpio: "Luck finds you through shared money, research and deep bonds.",
  Sagittarius: "Luck finds you through travel, teaching, publishing and faith.",
  Capricorn: "Luck finds you through structure, status and steady ambition.",
  Aquarius: "Luck finds you through tech, networks and future-facing ideas.",
  Pisces: "Luck finds you through art, spirit, healing and kindness.",
};

export interface Row { title: string; text: string }
export interface HigherSelf {
  /** One line to remember. */
  headline: string;
  /** The number of who you grow into: maturity if we have a name, else life path. */
  number: number;
  numberName: string;
  northNode: Sign;
  southNode: Sign;
  soul: Row[];
  numbers: Row[];
  /** Notes on what was left out, e.g. no birth time. */
  notes: string[];
}

export function higherSelf(chart: Chart, fullName: string): HigherSelf {
  const { y, m, d } = chart.birth.local;
  const lp = lifePath(y, m, d);
  const names = nameNumbers(fullName);
  const north = sign(chart.lon.NorthNode);
  const south = opposite(north);
  const sun = sign(chart.lon.Sun), moon = sign(chart.lon.Moon);
  const sat = sign(chart.lon.Saturn), jup = sign(chart.lon.Jupiter);
  const nodeHouse = chart.house?.NorthNode;

  const soul: Row[] = [
    { title: `Soul direction · North Node in ${north}`, text: NODE[north].toward + (nodeHouse ? ` ${NODE_HOUSE[nodeHouse]}` : "") },
    { title: `What you already know · South Node in ${south}`, text: `Your comfort zone and past-life gifts. Use them, but don't hide in them. Let go of: ${NODE[north].release.charAt(0).toLowerCase()}${NODE[north].release.slice(1)}` },
    { title: `Your core light · Sun in ${sun}`, text: SUN[sun] },
    { title: `What your soul needs · Moon in ${moon}`, text: MOON[moon] },
    { title: `Your great teacher · Saturn in ${sat}`, text: SATURN[sat] },
    { title: `Where grace flows · Jupiter in ${jup}`, text: JUPITER[jup] },
  ];

  const say = (n: number, role: string) => `${NUM[n].name}: ${role} ${NUM[n].core}. Gift: ${NUM[n].gift}. Watch for ${NUM[n].shadow}.`;
  const numbers: Row[] = [{ title: `Life path ${lp}`, text: say(lp, "your purpose is") }];
  const notes: string[] = [];
  let number = lp;
  if (names) {
    const mat = maturity(lp, names.expression);
    number = mat;
    numbers.push(
      { title: `Higher self (maturity) ${mat}`, text: `${say(mat, "after about 35, life pulls you toward")} This is the self you grow into.` },
      { title: `Expression ${names.expression}`, text: say(names.expression, "your talents point to") },
    );
    if (names.soulUrge) numbers.push({ title: `Soul urge ${names.soulUrge}`, text: say(names.soulUrge, "deep down, your heart wants") });
    if (names.personality) numbers.push({ title: `Personality ${names.personality}`, text: `${NUM[names.personality].name}: people first see someone made for ${NUM[names.personality].core}. Gift: ${NUM[names.personality].gift}. Watch for ${NUM[names.personality].shadow}.` });
  } else notes.push("Add your full birth name to get your higher self, soul urge and expression numbers.");
  const bd = birthdayNumber(d);
  numbers.push({ title: `Birthday ${bd}`, text: `A small extra gift: ${NUM[bd].gift}.` });
  if (!nodeHouse) notes.push("Add your birth time and city to see which part of life your soul direction plays out in.");

  return {
    headline: `${NUM[number].name} on ${/^[AEIOU]/.test(north) ? "an" : "a"} ${north} path: ${NODE[north].toward.split(".")[0].toLowerCase()}.`,
    number, numberName: NUM[number].name, northNode: north, southNode: south, soul, numbers, notes,
  };
}
