// How the match is likely to be today, in plain words. Used on the match page
// and in the daily phone notes.
import type { DailyFacts } from "@kissmet/engine";

type Mood = DailyFacts["mood"];

export const MOOD: Record<Mood, string> = {
  open: "Open today. A good day to reach out.",
  slow: "Slow to respond today. Keep messages short.",
  touchy: "Touchy today. Skip anything that could start an argument.",
  "low-energy": "Low on energy. Don't push plans or deep talks.",
  intense: "Feeling things strongly today. Be gentle.",
  steady: "An ordinary day. No need to overthink it.",
};
