import { todayIn } from "@birthday/dates";
import { openStore } from "../db/store.ts";
import { REMINDER_BADGE, REMINDER_ICON, sendDueReminders } from "../reminders/check.ts";
import { PERIODIC_SYNC_TAG } from "../reminders/support.ts";

/*
 * The service worker. It does three jobs:
 *   1. keeps a copy of the app shell, so the app opens with no network;
 *   2. runs the reminder check when the browser fires a periodic sync (Chromium, installed app only);
 *   3. opens the right page when a notification is clicked.
 * It is built separately by vite.sw.config.ts, which fills in the two constants below.
 */

declare const __PRECACHE__: string[];
declare const __BUILD__: string;

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE = `birthday-shell-${__BUILD__}`;

interface PeriodicSyncEvent extends ExtendableEvent {
  readonly tag: string;
}

sw.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(__PRECACHE__))
      // A new version takes over as soon as it is installed. The page holds no state that a newer
      // shell could break: everything lives in IndexedDB, which both versions read the same way.
      .then(() => sw.skipWaiting()),
  );
});

sw.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => sw.clients.claim()),
  );
});

sw.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // The API is never cached: a greeting must come from the server or from the page's own templates.
  if (request.method !== "GET" || url.origin !== sw.location.origin || url.pathname.startsWith("/api/"))
    return;

  if (request.mode === "navigate") {
    // Network first, so a new release shows up on the next visit; the cached shell covers being offline.
    event.respondWith(
      fetch(request).catch(async () => (await caches.match("/index.html")) ?? Response.error()),
    );
    return;
  }
  event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request)));
});

async function checkReminders() {
  const store = await openStore();
  try {
    const settings = await store.loadSettings();
    if (!settings.remindersOn || Notification.permission !== "granted") return;
    await sendDueReminders({
      people: await store.listPeople(),
      settings,
      today: todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone, new Date()),
      sent: await store.loadSentReminders(),
      markSent: (keys) => store.markRemindersSent(keys),
      show: ({ title, body, tag, url }) =>
        sw.registration.showNotification(title, {
          body,
          tag,
          icon: REMINDER_ICON,
          badge: REMINDER_BADGE,
          data: { url },
        }),
    });
  } finally {
    store.close();
  }
}

sw.addEventListener("periodicsync", (event) => {
  const sync = event as PeriodicSyncEvent;
  if (sync.tag === PERIODIC_SYNC_TAG) sync.waitUntil(checkReminders());
});

sw.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data as { url?: unknown } | null;
  const path = typeof data?.url === "string" ? data.url : "/";
  event.waitUntil(
    sw.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      const open = windows[0];
      if (!open) return sw.clients.openWindow(path);
      await open.focus();
      return open.navigate(path);
    }),
  );
});
