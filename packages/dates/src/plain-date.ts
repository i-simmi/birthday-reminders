/**
 * A calendar date with no time and no zone. Birthdays are calendar dates: someone born on 3 May has a
 * birthday on 3 May wherever they are, so nothing in this package stores an instant.
 */
export interface PlainDate {
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

// Day arithmetic goes through UTC day numbers, so a daylight-saving change can never make a day 23 or 25 hours.
const DAY_MS = 86_400_000;

function dayNumber(date: PlainDate): number {
  return Date.UTC(date.year, date.month - 1, date.day) / DAY_MS;
}

function fromDayNumber(days: number): PlainDate {
  const utc = new Date(days * DAY_MS);
  return { year: utc.getUTCFullYear(), month: utc.getUTCMonth() + 1, day: utc.getUTCDate() };
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: PlainDate, to: PlainDate): number {
  return dayNumber(to) - dayNumber(from);
}

export function addDays(date: PlainDate, days: number): PlainDate {
  return fromDayNumber(dayNumber(date) + days);
}

export function isSameDate(a: PlainDate, b: PlainDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

/** 0 is Sunday, 6 is Saturday. */
export function dayOfWeek(date: PlainDate): number {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
}

/** `2026-03-09`. Used as a stable key, and as the value of a date input. */
export function toIsoDate(date: PlainDate): string {
  const pad = (value: number, width: number) => String(value).padStart(width, "0");
  return `${pad(date.year, 4)}-${pad(date.month, 2)}-${pad(date.day, 2)}`;
}

/**
 * The calendar date it is right now in a time zone. This is the only place an instant becomes a date:
 * at 23:30 in Los Angeles it is already tomorrow in Delhi, and "today's birthdays" must follow the
 * person looking at the screen.
 */
export function todayIn(timeZone: string, now: Date): PlainDate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: read("year"), month: read("month"), day: read("day") };
}

/**
 * The weeks of a month as rows of seven dates, padded with days from the months either side.
 * `firstDayOfWeek` is 0 for Sunday or 1 for Monday.
 */
export function monthGrid(year: number, month: number, firstDayOfWeek: number): PlainDate[][] {
  const first: PlainDate = { year, month, day: 1 };
  const lead = (dayOfWeek(first) - firstDayOfWeek + 7) % 7;
  const cells = Math.ceil((lead + daysInMonth(year, month)) / 7) * 7;
  const start = addDays(first, -lead);
  const weeks: PlainDate[][] = [];
  for (let index = 0; index < cells; index += 7) {
    weeks.push(Array.from({ length: 7 }, (_, offset) => addDays(start, index + offset)));
  }
  return weeks;
}

/** The same day of the month `months` later (or earlier), pulled back to the month's last day when it has fewer days. */
export function addMonths(date: PlainDate, months: number): PlainDate {
  const index = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(index / 12);
  const month = (((index % 12) + 12) % 12) + 1;
  return { year, month, day: Math.min(date.day, daysInMonth(year, month)) };
}
