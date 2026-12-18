// The daily note about someone you follow: how they're likely to be today and
// the best time to message. Built on the phone from their saved birth details;
// only the finished sentence goes into the notification.
import { buildChart, dailyFacts, resolveBirth, type Person } from "@kissmet/engine";
import { MOOD } from "./moods";

export interface DailyNote { date: string; at: Date; title: string; body: string }

/** Local YYYY-MM-DD for a moment, in the device's time zone. */
export const localDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Notes for the next `days` days, each set for `hour`:00 local time. Skips any
 * time that has already passed. `tz` is the viewer's IANA time zone.
 */
export function dailyNotes(them: Person, tz: string, opts: { days?: number; hour?: number; now?: Date } = {}): DailyNote[] {
  const days = opts.days ?? 14, hour = opts.hour ?? 9, now = opts.now ?? new Date();
  const chart = buildChart(resolveBirth(them.birth));
  const out: DailyNote[] = [];
  for (let i = 0; i <= days; i++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour, 0, 0, 0);
    if (at <= now) continue;
    const date = localDate(at);
    const f = dailyFacts(chart, date, tz);
    out.push({
      date, at,
      title: `Today with ${them.name}`,
      body: `${MOOD[f.mood]} Best time to message: ${f.talkWindow.label}.`,
    });
    if (out.length >= days) break;
  }
  return out;
}
