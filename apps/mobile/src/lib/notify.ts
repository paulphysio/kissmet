// Daily notes as local phone notifications. Nothing goes through a server:
// the phone works out the next two weeks of notes and schedules them, and
// refreshes them each time the app opens.
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { getProfile, loadProfiles } from "./profiles";
import { toPerson } from "./pair";
import { dailyNotes } from "./dailyNote";
import { loadNotify, setNotify, type NotifySettings } from "./notifySettings";

export const NOTIFY_SUPPORTED = true;
export const NOTIFY_UNSUPPORTED_TEXT = "";

const CHANNEL = "daily";
const DAYS = 14; // well under iOS's limit of 64 pending notifications

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

async function schedule(s: NotifySettings): Promise<boolean> {
  await loadProfiles();
  const p = getProfile(s.personId);
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!p?.draft.city) return false;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  for (const n of dailyNotes(toPerson(p.draft), tz, { days: DAYS, hour: s.hour })) {
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.body, data: { url: "/people" } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at, channelId: CHANNEL },
    });
  }
  return true;
}

export type EnableResult = "on" | "denied" | "failed";

/** Asks for permission if needed, saves the choice and schedules two weeks of notes. */
export async function enableDaily(personId: string, hour = 9): Promise<EnableResult> {
  try {
    if (Platform.OS === "android") {
      // AndroidImportance is re-exported through a types file the lint rule cannot follow; tsc checks it.
      // eslint-disable-next-line import/namespace
      await Notifications.setNotificationChannelAsync(CHANNEL, { name: "Daily notes", importance: Notifications.AndroidImportance.DEFAULT });
    }
    let perm = await Notifications.getPermissionsAsync();
    if (!perm.granted && perm.canAskAgain) perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return "denied";
    const s = { personId, hour };
    if (!(await schedule(s))) return "failed";
    setNotify(s);
    return "on";
  } catch {
    return "failed";
  }
}

export async function disableDaily() {
  setNotify(null);
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
}

/** Called when the app opens: tops the schedule back up to two weeks. */
export async function refreshDaily() {
  try {
    const s = await loadNotify();
    if (!s) return;
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    if (!(await schedule(s))) setNotify(null);
  } catch { /* try again next launch */ }
}
