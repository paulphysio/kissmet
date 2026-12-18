// Web: browsers can't schedule notifications without a push server, so daily
// notes are a phone-app feature. The web shows them on the match page instead.
import type { NotifySettings } from "./notifySettings";

export const NOTIFY_SUPPORTED = false;
export const NOTIFY_UNSUPPORTED_TEXT =
  "Daily notes on your lock screen come with the phone app. On the web, open Kissmet and your match page shows today’s note.";

export type EnableResult = "on" | "denied" | "failed";
export async function enableDaily(_personId: string, _hour?: number): Promise<EnableResult> { return "failed"; }
export async function disableDaily() {}
export async function refreshDaily() {}
export type { NotifySettings };
