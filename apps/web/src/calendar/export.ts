import { buildCalendar } from "@birthday/dates";
import { downloadFile, slug } from "../app/download.ts";
import type { Person, Settings } from "../people/schema.ts";

/** Downloads an .ics file with a yearly event per person. One person gets their name in the file name. */
export function downloadCalendar(people: readonly Person[], settings: Settings, now: Date) {
  const ics = buildCalendar(people, { leapDayRule: settings.leapDayRule, now });
  const [only] = people;
  const filename = people.length === 1 && only ? `${slug(only.name)}-birthday.ics` : "birthdays.ics";
  downloadFile(filename, ics, "text/calendar;charset=utf-8");
}
