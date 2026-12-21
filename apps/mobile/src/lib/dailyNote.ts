// The daily notification: your fortune cookie, and optionally a line about one
// person you follow. Built on the phone; only the finished sentences leave it.
import { buildChart, dailyFacts, resolveBirth, type Person } from "@kissmet/engine";
import { MOOD } from "./moods";
import { fortuneCookie } from "./today";

export interface DailyNote { date: string; at: Date; title: string; body: string }

/** Local YYYY-MM-DD for a moment, in the device's time zone. */
export const localDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * The daily notification: your fortune cookie (lucky colour and time, and the
 * dating tip), plus one line about `them` if you follow someone. One per day
 * for the next `days` days at `hour`:00, skipping times already gone.
 */
export function cookieNotes(me: Person, tz: string, opts: { days?: number; hour?: number; now?: Date; them?: Person } = {}): DailyNote[] {
  const days = opts.days ?? 14, hour = opts.hour ?? 8, now = opts.now ?? new Date();
  const theirChart = opts.them ? buildChart(resolveBirth(opts.them.birth)) : null;
  const out: DailyNote[] = [];
  for (let i = 0; i <= days && out.length < days; i++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour, 0, 0, 0);
    if (at <= now) continue;
    const date = localDate(at);
    const c = fortuneCookie(me, me.birth.date, date, tz);
    let body = c.tip;
    if (theirChart && opts.them) body += ` ${opts.them.name}: ${MOOD[dailyFacts(theirChart, date, tz).mood]}`;
    out.push({ date, at, title: `🥠 Lucky ${c.luckyColour.name.toLowerCase()} · ${c.luckyTime}`, body });
  }
  return out;
}
