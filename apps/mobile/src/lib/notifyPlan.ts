// Works out the next days of daily notifications from the saved profiles.
// Shared by the phone app (schedules them on the phone) and the web app
// (sends only the finished text to the push server).
import { cookieNotes, type DailyNote } from "./dailyNote";
import { toPerson } from "./pair";
import { getMeProfile, getProfile, loadProfiles } from "./profiles";
import type { NotifySettings } from "./notifySettings";

export const NOTIFY_DAYS = 14;
export const deviceTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

/** Null when you haven't added yourself (with a birth place) yet. */
export async function planNotes(s: NotifySettings, days = NOTIFY_DAYS, now?: Date): Promise<DailyNote[] | null> {
  await loadProfiles();
  const me = getMeProfile();
  if (!me?.draft.city) return null;
  const them = s.personId ? getProfile(s.personId) : undefined;
  return cookieNotes(toPerson(me.draft), deviceTz(), {
    days, hour: s.hour, now, them: them?.draft.city ? toPerson(them.draft) : undefined,
  });
}
