// Aether's look: an astronomical instrument at night. Ink-black, starlight
// white, hairline rulers and corner marks, and one accent, the vermilion of a
// lì xì. The colour comes from light in the 3D objects, not from the interface.
// Serif for headlines, Inter for text, mono for readouts.
import { Platform, type ViewStyle } from "react-native";

export const C = {
  bg: "#08080A",
  card: "#0E0E11",
  raised: "#141417",
  edge: "#232327",
  ink: "#ECEAE4",
  body: "#BDBAB2",
  mute: "#86837B",
  faint: "#57554F",
  onInk: "#0B0B0D",
};

/** Hairlines and fills, as rgba so they sit on the star field. */
export const H = {
  line: "rgba(236,234,228,0.11)",
  lineStrong: "rgba(236,234,228,0.26)",
  glass: "rgba(12,12,15,0.62)",
  glassHi: "rgba(236,234,228,0.05)",
};

/**
 * The accent. `gold` is the old name, kept so every screen picks the new
 * colour up: it now holds vermilion.
 */
export const A = {
  gold: "#E5533D",
  goldHi: "#F07A63",
  goldDeep: "#A8321F",
  goldSoft: "rgba(229,83,61,0.12)",
  /** Gold foil, only on the pack itself. */
  foil: "#D8B46E",
  up: "#9CCFB2",
  down: "#E58A78",
  // Kept for older imports; all map onto the restrained palette.
  violet: "#ECEAE4",
  pink: "#E5533D",
  cyan: "#ECEAE4",
};

const web = Platform.OS === "web";
/** Font stacks. The web loads Inter, Instrument Serif and JetBrains Mono from /fonts. */
export const F = {
  sans: web ? "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" : undefined,
  serif: web ? "'Instrument Serif', 'Iowan Old Style', Georgia, serif" : Platform.OS === "ios" ? "Georgia" : "serif",
  mono: web ? "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" : Platform.OS === "ios" ? "Menlo" : "monospace",
};

/** Panels: a dark veil over the stars with a faint blur, no glossy glass. */
export const FROST = (web ? { backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" } : {}) as ViewStyle;

/** Corner radius for panels and buttons: nearly square, like instrument plates. */
export const RADIUS = 3;

/** A colour at some opacity: tint("#ffffff", 0.1). Takes "#rrggbb". */
export function tint(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Small tracked capitals, for section labels. */
export const label = { fontFamily: F.mono, fontSize: 10, letterSpacing: 1.8, fontWeight: "500" as const, textTransform: "uppercase" as const };

/**
 * Where a sign sits in the sky: its band of ecliptic longitude and the right
 * ascension and declination of the band's middle (obliquity 23.44°).
 */
export function signSky(index: number) {
  const lam = (index * 30 + 15) * (Math.PI / 180);
  const eps = 23.4393 * (Math.PI / 180);
  let ra = Math.atan2(Math.sin(lam) * Math.cos(eps), Math.cos(lam)) * (12 / Math.PI);
  if (ra < 0) ra += 24;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam)) * (180 / Math.PI);
  const h = Math.floor(ra), m = Math.round((ra - h) * 60);
  return {
    band: `${index * 30}°–${index * 30 + 30}°`,
    ra: `${String(h).padStart(2, "0")}h ${String(m % 60).padStart(2, "0")}m`,
    dec: `${dec >= 0 ? "+" : "−"}${Math.abs(dec).toFixed(1)}°`,
  };
}

/** Older names used by the pack screens, mapped onto the palette. */
export const W = {
  violet: C.ink,
  green: A.gold,
  gold: A.gold,
  red: "#7E2630",
  redDeep: "#3A0F15",
  flap: "#561821",
  glass: H.glass,
  glassEdge: H.line,
  down: A.down,
  up: A.up,
};
