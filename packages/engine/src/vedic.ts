// Vedic compatibility: Ashtakoota guna milan (36 points) from the sidereal Moon,
// plus Manglik (Kuja) dosha from the Moon chart.
//
// Traditional tables are written for a groom and a bride. Kissmet is
// gender-neutral, so every asymmetric koota is scored in both directions and
// averaged. That is a deliberate product choice: document it in the app.
//
// TODO(verify): cross-check totals against two established kundli calculators
// for at least 10 known pairs before launch, especially the Vashya table, which
// varies between published sources.
import { type Chart, lahiriAyanamsa, norm360 } from "./astro.js";

export const NAKSHATRAS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu",
  "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta",
  "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha",
  "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada",
  "Uttara Bhadrapada", "Revati",
] as const;
export const RASHIS = [
  "Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya",
  "Tula", "Vrischika", "Dhanu", "Makara", "Kumbha", "Meena",
] as const;

// Yoni animals by nakshatra (index into YONI_NAMES).
const YONI_NAMES = ["Horse", "Elephant", "Sheep", "Serpent", "Dog", "Cat", "Rat", "Cow", "Buffalo", "Tiger", "Deer", "Monkey", "Mongoose", "Lion"];
const NAK_YONI = [0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1];
const YONI = [
  [4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 3, 3, 2, 1],
  [2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0],
  [2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 1],
  [3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2],
  [2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1],
  [2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2, 1],
  [2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 1, 2],
  [1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1],
  [0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1],
  [1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 1, 1, 2, 1],
  [3, 2, 2, 2, 0, 3, 2, 3, 2, 1, 4, 2, 2, 1],
  [3, 3, 0, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3, 2],
  [2, 2, 3, 0, 1, 2, 1, 2, 2, 2, 2, 3, 4, 2],
  [1, 0, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 2, 4],
];

// Gana: 0 Deva, 1 Manushya, 2 Rakshasa.
const GANA_NAMES = ["Deva", "Manushya", "Rakshasa"];
const NAK_GANA = [0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0];
const GANA = [[6, 6, 1], [5, 6, 0], [1, 0, 6]]; // [groom][bride]

// Nadi: 0 Adi, 1 Madhya, 2 Antya.
const NADI_NAMES = ["Adi", "Madhya", "Antya"];
const NAK_NADI = [0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2];

// Varna by rashi: 4 Brahmin, 3 Kshatriya, 2 Vaishya, 1 Shudra.
const RASHI_VARNA = [3, 2, 1, 4, 3, 2, 1, 4, 3, 2, 1, 4];

// Vashya groups: 0 Chatushpada, 1 Manava, 2 Jalachara, 3 Vanachara, 4 Keeta.
const VASHYA = [
  [2, 1, 1, 0.5, 1],
  [0.5, 2, 0.5, 0, 1],
  [1, 0.5, 2, 1, 1],
  [0, 0, 0, 2, 0],
  [1, 1, 1, 0, 2],
];
function vashyaGroup(sidLon: number): number {
  const r = Math.floor(sidLon / 30);
  const inFirstHalf = sidLon % 30 < 15;
  switch (r) {
    case 0: case 1: return 0;
    case 2: case 5: case 6: case 10: return 1;
    case 3: case 11: return 2;
    case 4: return 3;
    case 7: return 4;
    case 8: return inFirstHalf ? 1 : 0;
    case 9: return inFirstHalf ? 0 : 2;
    default: return 1;
  }
}

// Rashi lords and natural planetary friendship (Parashari).
type G = "Sun" | "Moon" | "Mars" | "Mercury" | "Jupiter" | "Venus" | "Saturn";
const RASHI_LORD: G[] = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"];
const FRIENDS: Record<G, { f: G[]; e: G[] }> = {
  Sun: { f: ["Moon", "Mars", "Jupiter"], e: ["Venus", "Saturn"] },
  Moon: { f: ["Sun", "Mercury"], e: [] },
  Mars: { f: ["Sun", "Moon", "Jupiter"], e: ["Mercury"] },
  Mercury: { f: ["Sun", "Venus"], e: ["Moon"] },
  Jupiter: { f: ["Sun", "Moon", "Mars"], e: ["Mercury", "Venus"] },
  Venus: { f: ["Mercury", "Saturn"], e: ["Sun", "Moon"] },
  Saturn: { f: ["Mercury", "Venus"], e: ["Sun", "Moon", "Mars"] },
};
const rel = (a: G, b: G) => (FRIENDS[a].f.includes(b) ? 1 : FRIENDS[a].e.includes(b) ? -1 : 0);
function grahaMaitri(r1: number, r2: number): number {
  const l1 = RASHI_LORD[r1], l2 = RASHI_LORD[r2];
  if (l1 === l2) return 5;
  const pair = [rel(l1, l2), rel(l2, l1)].sort().join(",");
  return ({ "1,1": 5, "0,1": 4, "0,0": 3, "-1,1": 1, "-1,0": 0.5, "-1,-1": 0 } as Record<string, number>)[pair];
}

const taraOk = (from: number, to: number) => ![3, 5, 7].includes((((to - from + 27) % 27) + 1) % 9 || 9);

export interface MoonInfo {
  sidLon: number;
  nakshatra: string;
  nakIndex: number;
  pada: number;
  rashi: string;
  rashiIndex: number;
  yoni: string;
  gana: string;
  nadi: string;
  manglik: boolean;
}

export function moonInfo(chart: Chart): MoonInfo {
  const ay = lahiriAyanamsa(chart.birth.utc);
  const sid = norm360(chart.lon.Moon! - ay);
  const nakIndex = Math.floor(sid / (360 / 27));
  const rashiIndex = Math.floor(sid / 30);
  // Manglik from the Moon: sidereal Mars in houses 1, 2, 4, 7, 8 or 12 counted from the Moon sign.
  const marsSign = Math.floor(norm360(chart.lon.Mars! - ay) / 30);
  const marsHouse = ((marsSign - rashiIndex + 12) % 12) + 1;
  return {
    sidLon: +sid.toFixed(3),
    nakshatra: NAKSHATRAS[nakIndex], nakIndex,
    pada: Math.floor((sid % (360 / 27)) / (360 / 108)) + 1,
    rashi: RASHIS[rashiIndex], rashiIndex,
    yoni: YONI_NAMES[NAK_YONI[nakIndex]],
    gana: GANA_NAMES[NAK_GANA[nakIndex]],
    nadi: NADI_NAMES[NAK_NADI[nakIndex]],
    manglik: [1, 2, 4, 7, 8, 12].includes(marsHouse),
  };
}

export interface Koota { name: string; points: number; max: number }
export interface VedicResult {
  total: number; // out of 36
  score: number; // 0–100
  kootas: Koota[];
  doshas: string[];
  A: MoonInfo;
  B: MoonInfo;
}

const avg = (x: number, y: number) => (x + y) / 2;

export function vedic(cA: Chart, cB: Chart): VedicResult {
  const A = moonInfo(cA), B = moonInfo(cB);
  const both = (f: (g: MoonInfo, b: MoonInfo) => number) => avg(f(A, B), f(B, A));

  const varna = both((g, b) => (RASHI_VARNA[g.rashiIndex] >= RASHI_VARNA[b.rashiIndex] ? 1 : 0));
  const vashya = both((g, b) => VASHYA[vashyaGroup(g.sidLon)][vashyaGroup(b.sidLon)]);
  const tOk = [taraOk(A.nakIndex, B.nakIndex), taraOk(B.nakIndex, A.nakIndex)].filter(Boolean).length;
  const tara = tOk * 1.5;
  const yoni = YONI[NAK_YONI[A.nakIndex]][NAK_YONI[B.nakIndex]];
  const maitri = grahaMaitri(A.rashiIndex, B.rashiIndex);
  const gana = both((g, b) => GANA[NAK_GANA[g.nakIndex]][NAK_GANA[b.nakIndex]]);
  const dist = ((B.rashiIndex - A.rashiIndex + 12) % 12) + 1; // 1..12
  const bhakootBad = [2, 12, 5, 9, 6, 8].includes(dist);
  const bhakoot = bhakootBad ? 0 : 7;
  const nadiSame = NAK_NADI[A.nakIndex] === NAK_NADI[B.nakIndex];
  const nadi = nadiSame ? 0 : 8;

  const kootas: Koota[] = [
    { name: "Varna", points: varna, max: 1 },
    { name: "Vashya", points: vashya, max: 2 },
    { name: "Tara", points: tara, max: 3 },
    { name: "Yoni", points: yoni, max: 4 },
    { name: "Graha Maitri", points: maitri, max: 5 },
    { name: "Gana", points: gana, max: 6 },
    { name: "Bhakoot", points: bhakoot, max: 7 },
    { name: "Nadi", points: nadi, max: 8 },
  ];
  const total = kootas.reduce((s, k) => s + k.points, 0);

  // Classical cancellation rules. Points stay as scored (as most kundli
  // software does); the dosha is reported as cancelled so readers aren't alarmed.
  const doshas: string[] = [];
  if (nadiSame) {
    const sameRashi = A.rashiIndex === B.rashiIndex;
    const sameNak = A.nakIndex === B.nakIndex;
    const cancel =
      sameRashi && !sameNak ? "same rashi, different nakshatra" :
      sameNak && !sameRashi ? "same nakshatra, different rashi" :
      sameNak && A.pada !== B.pada ? "same nakshatra, different pada" : "";
    doshas.push(cancel ? `Nadi dosha (cancelled: ${cancel})` : "Nadi dosha");
  }
  if (bhakootBad) {
    const l1 = RASHI_LORD[A.rashiIndex], l2 = RASHI_LORD[B.rashiIndex];
    const cancel =
      l1 === l2 ? `both rashis ruled by ${l1}` :
      rel(l1, l2) === 1 && rel(l2, l1) === 1 ? `rashi lords ${l1} and ${l2} are friends` : "";
    doshas.push(cancel ? `Bhakoot dosha (cancelled: ${cancel})` : "Bhakoot dosha");
  }
  if (gana <= 1) doshas.push("Gana dosha");
  if (A.manglik !== B.manglik) doshas.push("Manglik mismatch");

  return { total, score: Math.round((total / 36) * 100), kootas, doshas, A, B };
}
