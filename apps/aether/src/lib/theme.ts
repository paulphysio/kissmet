// Stark monochrome, like the Aether deck: near-black, white type, one silver
// for quiet text. "Good" is a filled white tile, "careful" an outlined one.
export const C = {
  bg: "#0a0a0a",
  card: "#141414",
  edge: "#2a2a2a",
  ink: "#f4f4f2",
  mute: "#9b9b96",
  faint: "#5c5c58",
  onInk: "#0a0a0a",
};

/** A colour at some opacity: tint("#ffffff", 0.1). Takes "#rrggbb". */
export function tint(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Small capitals labels, like the deck's section tags. */
export const label = { fontSize: 11, letterSpacing: 2.2, fontWeight: "700" as const, textTransform: "uppercase" as const };

/** Web3 accents for the stock-pack screens: Solana violet and green, Tết red and gold. */
export const W = {
  violet: "#9945FF",
  green: "#14F195",
  gold: "#F5C451",
  red: "#D7263D",
  redDeep: "#9C1328",
  flap: "#B81D33",
  glass: "#12101A",
  glassEdge: "#3B2F55",
  down: "#FF7A85",
};
