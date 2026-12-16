// Noir, antique gold and a touch of cosmic blue. Token names stay stable so
// screens don't care about the palette: `rose` is the primary accent (gold),
// `violet` the second person's colour (cosmic blue).
export const C = {
  bg: "#0b0a0f",
  card: "#15131b",
  cardEdge: "#3b3222",
  ink: "#efe6d2",
  mute: "#a59c8a",
  rose: "#d4af62",
  gold: "#f0d595",
  violet: "#5b80d6",
  blue: "#1b2a55",
  good: "#9fd3a8",
  warn: "#e8a15f",
  onAccent: "#14110a",
};

/** Cinzel for headings and numbers, Cormorant italic for incantations. Body stays system. */
export const F = {
  display: "Cinzel_600SemiBold",
  displayBold: "Cinzel_700Bold",
  serif: "CormorantGaramond_500Medium_Italic",
};

export const verdict = (score: number) =>
  score >= 75 ? "Rare fit" : score >= 60 ? "Strong pull" : score >= 45 ? "Workable, with effort" : "Hard mode";
