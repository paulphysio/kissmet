// Aether's look: obsidian black, hairline edges, one champagne accent, and quiet
// metallic tones for rarity. Serif for headlines, Inter for text, mono for numbers.
import { Platform } from "react-native";

export const C = {
  bg: "#060608",
  card: "#0D0D11",
  raised: "#121217",
  edge: "#1F1F26",
  ink: "#ECECEE",
  body: "#C9C9CF",
  mute: "#8A8A93",
  faint: "#55555E",
  onInk: "#0A0A0C",
};

/** Hairlines and glass, as rgba so they sit on any background. */
export const H = {
  line: "rgba(255,255,255,0.07)",
  lineStrong: "rgba(255,255,255,0.14)",
  glass: "rgba(255,255,255,0.025)",
  glassHi: "rgba(255,255,255,0.05)",
};

/** The one accent (champagne), plus quiet up/down for prices. */
export const A = {
  gold: "#D4B47A",
  goldHi: "#EBD3A2",
  goldDeep: "#8C7347",
  goldSoft: "rgba(212,180,122,0.12)",
  up: "#8FD3B0",
  down: "#E39A9A",
};

const web = Platform.OS === "web";
/** Font stacks. The web loads Inter, Instrument Serif and JetBrains Mono from /fonts. */
export const F = {
  sans: web ? "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" : undefined,
  serif: web ? "'Instrument Serif', 'Iowan Old Style', Georgia, serif" : Platform.OS === "ios" ? "Georgia" : "serif",
  mono: web ? "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" : Platform.OS === "ios" ? "Menlo" : "monospace",
};

/** A colour at some opacity: tint("#ffffff", 0.1). Takes "#rrggbb". */
export function tint(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Small tracked capitals, for section labels. */
export const label = { fontFamily: F.sans, fontSize: 10.5, letterSpacing: 2.4, fontWeight: "600" as const, textTransform: "uppercase" as const };

/** Older names used by the pack screens, mapped onto the new palette. */
export const W = {
  violet: "#9C93C7",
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
