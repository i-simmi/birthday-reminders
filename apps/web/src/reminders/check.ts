import { type PlainDate, ageOn, dueReminders } from "@birthday/dates";
import { formatLongDate } from "../people/format.ts";
import type { Person, Settings } from "../people/schema.ts";

export interface ReminderNotification {
  title: string;
  body: string;
  /** Same as the reminder's key. The browser replaces a notification that has the same tag, so the page and the service worker cannot show one reminder twice. */
  tag: string;
  /** Where a click on the notification goes. */
  url: string;
}

export const REMINDER_ICON = "/icons/icon-192.png";
export const REMINDER_BADGE = "/icons/badge-96.png";

/** The words of each reminder that is due and has not been shown yet. */
export function dueNotifications(
  people: readonly Person[],
  settings: Pick<Settings, "leapDayRule" | "dateFormat">,
  today: PlainDate,
  sent: ReadonlySet<string>,
): ReminderNotification[] {
  return dueReminders(people, today, settings.leapDayRule, sent).flatMap((due) => {
    const person = people.find((candidate) => candidate.id === due.personId);
    if (!person) return [];
    const turning = ageOn(person.birthday, due.date);
    const age = turning === undefined || turning === 0 ? "" : `Turning ${turning}. `;
    const url = `/people/${encodeURIComponent(person.id)}`;
    if (due.kind === "on_the_day") {
      return [
        {
          title: `${person.name}'s birthday is today`,
          body: `${age}Open the app to write a greeting.`,
          tag: due.key,
          url,
        },
      ];
    }
    const when = due.daysUntil === 1 ? "tomorrow" : `in ${due.daysUntil} days`;
    return [
      {
        title: `${person.name}'s birthday is ${when}`,
        body: `${age}${formatLongDate(due.date, settings.dateFormat)}.`,
        tag: due.key,
        url,
      },
    ];
  });
}

/**
 * Shows every due reminder and records it as sent. Used by the open page and by the service worker,
 * each with its own way to show a notification. A reminder is recorded only after it was shown, so a
 * failure leaves it due for the next check.
 */
export async function sendDueReminders(input: {
  people: readonly Person[];
  settings: Pick<Settings, "leapDayRule" | "dateFormat">;
  today: PlainDate;
  sent: ReadonlySet<string>;
  show: (notification: ReminderNotification) => Promise<void>;
  markSent: (keys: string[]) => Promise<void>;
}): Promise<number> {
  const shown: string[] = [];
  for (const notification of dueNotifications(input.people, input.settings, input.today, input.sent)) {
    await input.show(notification);
    shown.push(notification.tag);
  }
  if (shown.length > 0) await input.markSent(shown);
  return shown.length;
}
