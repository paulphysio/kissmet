// Daily notifications in the phone app: your fortune cookie (and, if you follow
// someone, a line about them). Nothing goes through a server: the phone works
// out the next two weeks and schedules them, and tops them up each time the
// app opens. The web version is notify.web.ts.
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { router, type Href } from "expo-router";
import { NOTIFY_DAYS, planNotes } from "./notifyPlan";
import { loadNotify, setNotify, type NotifySettings } from "./notifySettings";

/** "ok": can turn on. The web version can also say "install", "none" or "off". */
export type NotifySupport = "ok" | "install" | "none" | "off";
export const notifySupport = (): NotifySupport => "ok";

const CHANNEL = "daily";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

async function schedule(s: NotifySettings): Promise<boolean> {
  const notes = await planNotes(s, NOTIFY_DAYS); // well under iOS's limit of 64 pending
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!notes) return false;
  for (const n of notes) {
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.body, data: { url: "/today" } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at, channelId: CHANNEL },
    });
  }
  return true;
}

export type EnableResult = "on" | "denied" | "failed" | "no-me";

/** Asks for permission if needed, saves the choice and schedules two weeks. */
export async function enableDaily(hour: number, personId: string | null): Promise<EnableResult> {
  try {
    if (Platform.OS === "android") {
      // AndroidImportance is re-exported through a types file the lint rule cannot follow; tsc checks it.
      // eslint-disable-next-line import/namespace
      await Notifications.setNotificationChannelAsync(CHANNEL, { name: "Daily fortune", importance: Notifications.AndroidImportance.DEFAULT });
    }
    let perm = await Notifications.getPermissionsAsync();
    if (!perm.granted && perm.canAskAgain) perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return "denied";
    const s = { hour, personId };
    if (!(await schedule(s))) return "no-me";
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

/** Called when the app opens or a profile changes: tops the schedule back up. */
export async function refreshDaily() {
  try {
    const s = await loadNotify();
    if (!s) return;
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    if (!(await schedule(s))) setNotify(null);
  } catch { /* try again next launch */ }
}

// Tapping a notification opens the page it points to (Today).
Notifications.addNotificationResponseReceivedListener((r) => {
  const url = r.notification.request.content.data?.url;
  if (typeof url === "string" && url.startsWith("/")) router.push(url as Href);
});
