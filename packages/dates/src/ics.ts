import type { Birthday, LeapDayRule } from "./birthday.ts";

export interface CalendarPerson {
  id: string;
  name: string;
  birthday: Birthday;
  remindDaysBefore: number;
}

export interface CalendarOptions {
  leapDayRule: LeapDayRule;
  /** Written as DTSTAMP on every event. */
  now: Date;
}

const CRLF = "\r\n";
const encoder = new TextEncoder();

/** RFC 5545 section 3.3.11: backslash, semicolon and comma are escaped, and a line break is written as \n. */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/**
 * RFC 5545 section 3.1: a content line is at most 75 octets, and a longer one continues on the next
 * line after a single space. The limit is in octets, not characters, so the cut must not land inside
 * a multi-byte UTF-8 character (a name in Devanagari is three bytes per letter).
 */
export function foldLine(line: string): string {
  if (encoder.encode(line).length <= 75) return line;
  const pieces: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    // Continuation lines start with a space, which uses one of their 75 octets.
    const limit = pieces.length === 0 ? 75 : 74;
    if (size + bytes > limit) {
      pieces.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += bytes;
  }
  pieces.push(current);
  return pieces.join(`${CRLF} `);
}

const pad = (value: number, width = 2) => String(value).padStart(width, "0");

function dateValue(year: number, month: number, day: number): string {
  return `${pad(year, 4)}${pad(month)}${pad(day)}`;
}

function utcStamp(date: Date): string {
  return (
    dateValue(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()) +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * The yearly rule. A plain FREQ=YEARLY on 29 February only repeats in leap years, because RFC 5545
 * skips dates that do not exist. So a leap-day birthday is written as "the last day of February"
 * (29th in a leap year, 28th otherwise) or as "day 60 of the year" (29 February in a leap year,
 * 1 March otherwise), depending on the rule the person chose.
 */
function yearlyRule(birthday: Birthday, rule: LeapDayRule): string {
  if (birthday.month === 2 && birthday.day === 29) {
    return rule === "feb28" ? "FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1" : "FREQ=YEARLY;BYYEARDAY=60";
  }
  return "FREQ=YEARLY";
}

/** An alarm at 09:00 local time, `daysBefore` days ahead of an all-day event that starts at midnight. */
function alarm(daysBefore: number, description: string): string[] {
  const trigger = daysBefore === 0 ? "PT9H" : `-P${daysBefore - 1}DT15H`;
  return [
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(description)}`,
    `TRIGGER:${trigger}`,
    "END:VALARM",
  ];
}

function event(person: CalendarPerson, options: CalendarOptions): string[] {
  const { birthday } = person;
  // With no birth year the series starts in 2000: a leap year, so 29 February is a real first date.
  const startYear = birthday.year ?? 2000;
  const start = new Date(Date.UTC(startYear, birthday.month - 1, birthday.day));
  const end = new Date(start.getTime() + 86_400_000);
  const summary = `${person.name}'s birthday`;
  const lines = [
    "BEGIN:VEVENT",
    `UID:${person.id}@birthday-reminders`,
    `DTSTAMP:${utcStamp(options.now)}`,
    `DTSTART;VALUE=DATE:${dateValue(start.getUTCFullYear(), start.getUTCMonth() + 1, start.getUTCDate())}`,
    `DTEND;VALUE=DATE:${dateValue(end.getUTCFullYear(), end.getUTCMonth() + 1, end.getUTCDate())}`,
    `RRULE:${yearlyRule(birthday, options.leapDayRule)}`,
    `SUMMARY:${escapeText(summary)}`,
    ...(birthday.year === undefined ? [] : [`DESCRIPTION:${escapeText(`Born in ${birthday.year}.`)}`]),
    "TRANSP:TRANSPARENT",
    "CATEGORIES:BIRTHDAY",
    ...alarm(0, `${summary} is today`),
  ];
  if (person.remindDaysBefore > 0) {
    const days = person.remindDaysBefore;
    lines.push(...alarm(days, `${summary} is in ${days} ${days === 1 ? "day" : "days"}`));
  }
  lines.push("END:VEVENT");
  return lines;
}

/**
 * An iCalendar file (RFC 5545) with one all-day event per person that repeats every year, an alarm
 * at 09:00 on the day, and a second alarm the chosen number of days before. Lines end in CRLF and
 * are folded at 75 octets.
 */
export function buildCalendar(people: readonly CalendarPerson[], options: CalendarOptions): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Birthday Reminders//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Birthdays",
    ...people.flatMap((person) => event(person, options)),
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join(CRLF) + CRLF;
}
