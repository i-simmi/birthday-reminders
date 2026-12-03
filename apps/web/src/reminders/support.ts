/*
 * What this browser can do for reminders. The web has no way to schedule a notification for a time
 * when the page is closed: the Notification Triggers proposal (showTrigger) was dropped, and the one
 * thing that exists, Periodic Background Sync, is Chromium-only, needs the app to be installed, and
 * fires when the browser chooses. docs/decisions.md lists the pages I read.
 */

export const PERIODIC_SYNC_TAG = "birthday-check";
const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

/** Not in TypeScript's DOM types yet. https://developer.mozilla.org/en-US/docs/Web/API/PeriodicSyncManager */
interface PeriodicSyncManager {
  register(tag: string, options?: { minInterval: number }): Promise<void>;
  unregister(tag: string): Promise<void>;
  getTags(): Promise<string[]>;
}
type RegistrationWithSync = ServiceWorkerRegistration & { periodicSync?: PeriodicSyncManager };

export type NotificationState = "unsupported" | NotificationPermission;
export type BackgroundState = "unsupported" | "not_allowed" | "registered";

export function notificationState(): NotificationState {
  return "Notification" in window ? Notification.permission : "unsupported";
}

/** The page's service worker registration, or undefined in a browser without one or in development. */
async function activeRegistration(): Promise<RegistrationWithSync | undefined> {
  if (!("serviceWorker" in navigator)) return undefined;
  return navigator.serviceWorker.getRegistration();
}

/**
 * Asks the browser for a periodic check. The answer is honest about the three outcomes: the API is
 * not there, the browser will not allow it for this site (usually because the app is not installed),
 * or the check is registered and the browser will run it when it sees fit.
 */
export async function registerBackgroundCheck(): Promise<BackgroundState> {
  const registration = await activeRegistration();
  if (!registration?.periodicSync) return "unsupported";
  try {
    const status = await navigator.permissions.query({ name: "periodic-background-sync" as PermissionName });
    if (status.state !== "granted") return "not_allowed";
    await registration.periodicSync.register(PERIODIC_SYNC_TAG, { minInterval: TWELVE_HOURS_MS });
    return "registered";
  } catch {
    // Chrome rejects the registration when the site is not installed or has too little engagement.
    return "not_allowed";
  }
}

export async function unregisterBackgroundCheck(): Promise<void> {
  const registration = await activeRegistration();
  if (!registration?.periodicSync) return;
  await registration.periodicSync.unregister(PERIODIC_SYNC_TAG).catch(() => undefined);
}

/** Shows a notification through the service worker when there is one, so a click on it can open the app. */
export async function showNotification(title: string, options: NotificationOptions): Promise<void> {
  const registration = await activeRegistration();
  if (registration) await registration.showNotification(title, options);
  else new Notification(title, options);
}
