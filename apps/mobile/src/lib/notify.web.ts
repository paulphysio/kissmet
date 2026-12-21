// Daily notifications on the web (iPhone home-screen app, Android browsers),
// through Web Push. The phone works out the next two weeks of messages and
// sends only the finished text, its time zone and the hour to the Kissmet
// server, which delivers one a day. No names or birth details leave the phone.
// iPhones only allow this once Kissmet is added to the Home Screen.
import { CHAT_URL } from "./chat";
import { deviceTz, NOTIFY_DAYS, planNotes } from "./notifyPlan";
import { getNotify, loadNotify, setNotify, type NotifySettings } from "./notifySettings";

export type NotifySupport = "ok" | "install" | "none" | "off";
export type EnableResult = "on" | "denied" | "failed" | "no-me";

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const canPush = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export function notifySupport(): NotifySupport {
  if (typeof window === "undefined") return "none";
  if (!CHAT_URL) return "off";
  if (isIos() && !standalone()) return "install"; // Safari tabs can't get push; the home-screen app can
  return canPush() ? "ok" : "none";
}

function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const t = b64.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(t + "=".repeat((4 - (t.length % 4)) % 4));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Push setup can hang (no network, a browser without a push service): give up after a while. */
function within<T>(p: Promise<T>, ms = 20000): Promise<T> {
  return Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
}

async function registration(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register("/sw.js");
  return navigator.serviceWorker.ready;
}

async function subscription(reg: ServiceWorkerRegistration): Promise<PushSubscription> {
  const old = await reg.pushManager.getSubscription();
  if (old) return old;
  const res = await fetch(`${CHAT_URL}/push/key`);
  if (!res.ok) throw new Error("no key");
  const { key } = (await res.json()) as { key: string };
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
}

async function post(body: unknown): Promise<boolean> {
  const res = await fetch(`${CHAT_URL}/push`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return res.ok;
}

/** Sends the next two weeks of messages. False if you haven't added yourself. */
async function upload(sub: PushSubscription, s: NotifySettings): Promise<boolean | "no-me"> {
  // From midnight, so today's message is included even if its hour has passed:
  // the server still sends it within two hours, and never twice.
  const d = new Date();
  const notes = await planNotes(s, NOTIFY_DAYS, new Date(d.getFullYear(), d.getMonth(), d.getDate()));
  if (!notes) return "no-me";
  const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  return post({
    op: "save",
    sub: { endpoint: j.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth } },
    tz: deviceTz(), hour: s.hour,
    days: notes.map((n) => ({ date: n.date, title: n.title, body: n.body })),
  });
}

/** Must be called straight from a tap: browsers only ask for permission then. */
export async function enableDaily(hour: number, personId: string | null): Promise<EnableResult> {
  if (notifySupport() !== "ok") return "failed";
  try {
    const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (perm !== "granted") return "denied";
    const s = { hour, personId };
    const r = await within(registration().then(subscription).then((sub) => upload(sub, s)));
    if (r === "no-me") return "no-me";
    if (!r) return "failed";
    setNotify(s);
    return "on";
  } catch {
    return "failed";
  }
}

export async function disableDaily() {
  const had = getNotify();
  setNotify(null);
  if (!had || !canPush()) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await post({ op: "remove", endpoint: sub.endpoint }).catch(() => false);
      await sub.unsubscribe();
    }
  } catch { /* nothing more to do */ }
}

/** Called when the app opens or a profile changes: sends fresh messages for the next two weeks. */
export async function refreshDaily() {
  try {
    const s = await loadNotify();
    if (!s || notifySupport() !== "ok" || Notification.permission !== "granted") return;
    const r = await within(registration().then(subscription).then((sub) => upload(sub, s)));
    if (r === "no-me") await disableDaily();
  } catch { /* try again next time */ }
}
