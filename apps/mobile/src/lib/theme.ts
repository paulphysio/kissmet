// Muted jewels on an emerald-black ground: antique gold leads, garnet is the
// second person's colour, emerald glows behind the ornament and oxblood backs
// the tarot cards. A film grain (components/Grain) sits over everything.
// `rose` is the primary accent (gold); the name stays so screens don't care.
export const C = {
  bg: "#0b110e",
  card: "#14201b",
  cardEdge: "#3b3424",
  ink: "#ece3cd",
  mute: "#a39b86",
  rose: "#c9a35b",
  gold: "#e6cd93",
  garnet: "#a5505a",
  emerald: "#245540",
  oxblood: "#3c1a21",
  good: "#9cc79f",
  warn: "#dc955c",
  onAccent: "#14110a",
};

/** A palette colour at some opacity: tint(C.card, 0.92). Takes "#rrggbb". */
export function tint(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Cinzel for headings and numbers, Cormorant italic for incantations. Body stays system. */
export const F = {
  display: "Cinzel_600SemiBold",
  displayBold: "Cinzel_700Bold",
  serif: "CormorantGaramond_500Medium_Italic",
};

export const verdict = (score: number) =>
  score >= 75 ? "Rare fit" : score >= 60 ? "Strong pull" : score >= 45 ? "Workable, with effort" : "Hard mode";
