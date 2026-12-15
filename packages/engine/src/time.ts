// Birth-time handling. Birth data arrives as a local wall-clock date/time plus an
// IANA time zone (e.g. "Asia/Kolkata"). We convert it to a UTC instant using the
// runtime's ICU time-zone database, which includes historical offsets.

export interface BirthInput {
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  /** Local clock time, HH:MM (24h). Omit when unknown: houses and the hour pillar are skipped. */
  time?: string;
  /** IANA time zone of the birth place, e.g. "Africa/Lagos". */
  tz: string;
  /** Birth place latitude in degrees, north positive. Needed for the ascendant. */
  lat?: number;
  /** Birth place longitude in degrees, east positive. */
  lon?: number;
}

export interface ResolvedBirth {
  input: BirthInput;
  utc: Date;
  timeKnown: boolean;
  /** Local calendar parts, used by numerology and BaZi. */
  local: { y: number; m: number; d: number; hh: number; mm: number };
}

/** Offset of `tz` from UTC at the given instant, in milliseconds. */
export function tzOffsetMs(instantMs: number, tz: string): number {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const p: Record<string, number> = {};
  for (const part of fmt.formatToParts(new Date(instantMs))) {
    if (part.type !== "literal") p[part.type] = Number(part.value);
  }
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instantMs / 1000) * 1000;
}

export function resolveBirth(input: BirthInput): ResolvedBirth {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.date);
  if (!dm) throw new Error(`Invalid date "${input.date}", expected YYYY-MM-DD`);
  const [y, m, d] = [Number(dm[1]), Number(dm[2]), Number(dm[3])];
  let hh = 12;
  let mm = 0;
  const timeKnown = Boolean(input.time);
  if (input.time) {
    const tm = /^(\d{1,2}):(\d{2})$/.exec(input.time);
    if (!tm) throw new Error(`Invalid time "${input.time}", expected HH:MM`);
    hh = Number(tm[1]);
    mm = Number(tm[2]);
    if (hh > 23 || mm > 59) throw new Error(`Invalid time "${input.time}"`);
  }
  // Unknown time: use local noon, which keeps the date right and the Moon within ~6.5°.
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  let utc = wall - tzOffsetMs(wall, input.tz);
  // Second pass settles instants that sit near a DST change.
  utc = wall - tzOffsetMs(utc, input.tz);
  return { input, utc: new Date(utc), timeKnown, local: { y, m, d, hh, mm } };
}

/** Julian Day Number (integer, for the civil date). */
export function julianDayNumber(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mmm = m + 12 * a - 3;
  return (
    d + Math.floor((153 * mmm + 2) / 5) + 365 * yy + Math.floor(yy / 4) -
    Math.floor(yy / 100) + Math.floor(yy / 400) - 32045
  );
}
