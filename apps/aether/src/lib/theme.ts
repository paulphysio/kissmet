// Aether's look: deep space black, frosted glass panels, and a neon gradient
// (violet → magenta → cyan) for accents. Serif for headlines, Inter for text,
// mono for numbers.
import { Platform, type ViewStyle } from "react-native";

export const C = {
  bg: "#05040C",
  card: "#0C0A18",
  raised: "#13102A",
  edge: "#221D3D",
  ink: "#F1EFFA",
  body: "#CBC7DD",
  mute: "#8C87A6",
  faint: "#5A5673",
  onInk: "#0A0816",
};

/** Hairlines and glass, as rgba so they sit on any background. */
export const H = {
  line: "rgba(255,255,255,0.09)",
  lineStrong: "rgba(255,255,255,0.2)",
  glass: "rgba(255,255,255,0.045)",
  glassHi: "rgba(255,255,255,0.08)",
};

/**
 * The accent. The old "gold" names now hold the neon violet so every screen
 * picks it up; cyan and pink complete the gradient.
 */
export const A = {
  gold: "#A78BFA",
  goldHi: "#D9C8FF",
  goldDeep: "#6D4AE8",
  goldSoft: "rgba(167,139,250,0.14)",
  violet: "#8B5CF6",
  pink: "#E44CD8",
  cyan: "#22D3EE",
  up: "#5EEAD4",
  down: "#FB7185",
};

/** The neon gradient, for buttons, borders and headline text. */
export const NEON = ["#7C5CFF", "#D946EF", "#22D3EE"] as const;
export const NEON_CSS = "linear-gradient(100deg, #9B7BFF 0%, #E46CF0 48%, #4FE0F5 100%)";

const web = Platform.OS === "web";
/** Font stacks. The web loads Inter, Instrument Serif and JetBrains Mono from /fonts. */
export const F = {
  sans: web ? "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" : undefined,
  serif: web ? "'Instrument Serif', 'Iowan Old Style', Georgia, serif" : Platform.OS === "ios" ? "Georgia" : "serif",
  mono: web ? "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" : Platform.OS === "ios" ? "Menlo" : "monospace",
};

/** Frosted glass: blurs what's behind it on the web; a plain translucent panel elsewhere. */
export const FROST = (web
  ? { backdropFilter: "blur(18px) saturate(160%)", WebkitBackdropFilter: "blur(18px) saturate(160%)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08), 0 20px 50px -30px rgba(0,0,0,0.8)" }
  : {}) as ViewStyle;

/** A colour at some opacity: tint("#ffffff", 0.1). Takes "#rrggbb". */
export function tint(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Small tracked capitals, for section labels. */
export const label = { fontFamily: F.sans, fontSize: 10.5, letterSpacing: 2.4, fontWeight: "600" as const, textTransform: "uppercase" as const };

/** Older names used by the pack screens, mapped onto the new palette. */
export const W = {
  violet: A.violet,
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
