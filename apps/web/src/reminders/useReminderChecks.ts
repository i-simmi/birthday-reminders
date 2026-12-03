import { useEffect } from "react";
import { useToday } from "../app/clock.tsx";
import { useAppData } from "../app/data.tsx";
import { REMINDER_BADGE, REMINDER_ICON, sendDueReminders } from "./check.ts";
import { notificationState, showNotification } from "./support.ts";

const HOUR_MS = 60 * 60 * 1000;

/**
 * Checks for due reminders while the app is open: when it loads, when the list or the date changes,
 * when the tab comes back into view, and once an hour. This is the part every browser supports.
 */
export function useReminderChecks() {
  const { people, settings, reminderLog } = useAppData();
  const today = useToday();
  const { remindersOn, leapDayRule, dateFormat } = settings;

  useEffect(() => {
    if (!remindersOn) return;
    let running = false;
    const check = async () => {
      // Two overlapping checks would both see the same reminders as unsent.
      if (running || notificationState() !== "granted") return;
      running = true;
      try {
        await sendDueReminders({
          people,
          settings: { leapDayRule, dateFormat },
          today,
          sent: await reminderLog.load(),
          markSent: reminderLog.mark,
          show: ({ title, body, tag, url }) =>
            showNotification(title, { body, tag, icon: REMINDER_ICON, badge: REMINDER_BADGE, data: { url } }),
        });
      } finally {
        running = false;
      }
    };
    const run = () => {
      void check();
    };
    run();
    const timer = window.setInterval(run, HOUR_MS);
    document.addEventListener("visibilitychange", run);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", run);
    };
  }, [people, remindersOn, leapDayRule, dateFormat, today, reminderLog]);
}
