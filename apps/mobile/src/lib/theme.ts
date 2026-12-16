export const C = {
  bg: "#140a18",
  card: "#211127",
  cardEdge: "#3a2142",
  ink: "#f6eef3",
  mute: "#b9a5b8",
  rose: "#ff4f86",
  gold: "#f2c14e",
  violet: "#9a7bff",
  good: "#7ee0a8",
  warn: "#ffb26b",
};

export const verdict = (score: number) =>
  score >= 75 ? "Rare fit" : score >= 60 ? "Strong pull" : score >= 45 ? "Workable, with effort" : "Hard mode";
