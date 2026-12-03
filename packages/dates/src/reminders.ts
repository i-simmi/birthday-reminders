import { type Birthday, type LeapDayRule, nextOccurrence } from "./birthday.ts";
import { type PlainDate, daysBetween, toIsoDate } from "./plain-date.ts";

export interface Remindable {
  id: string;
  birthday: Birthday;
  /** Days before the birthday to send the early reminder; 0 means only on the day. */
  remindDaysBefore: number;
}

export interface DueReminder {
  personId: string;
  kind: "on_the_day" | "ahead";
  daysUntil: number;
  date: PlainDate;
  /** Identifies this reminder for this year's birthday, so it is sent once. */
  key: string;
}

/**
 * Which reminders should be shown now. The check only runs when the browser lets it (the app is
 * open, or a periodic sync fires), so the early reminder is "due" on any day inside its window, not
 * just on the exact day: opening the app two days before a birthday still shows a three-day reminder
 * that was missed. `sent` holds the keys already shown.
 */
export function dueReminders(
  people: readonly Remindable[],
  today: PlainDate,
  rule: LeapDayRule,
  sent: ReadonlySet<string>,
): DueReminder[] {
  const due: DueReminder[] = [];
  for (const person of people) {
    const date = nextOccurrence(person.birthday, today, rule);
    const daysUntil = daysBetween(today, date);
    const kind = daysUntil === 0 ? "on_the_day" : "ahead";
    if (kind === "ahead" && daysUntil > person.remindDaysBefore) continue;
    const key = `${person.id}|${toIsoDate(date)}|${kind}`;
    if (!sent.has(key)) due.push({ personId: person.id, kind, daysUntil, date, key });
  }
  return due.sort((a, b) => a.daysUntil - b.daysUntil);
}
