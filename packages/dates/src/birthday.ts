import { type PlainDate, daysBetween, daysInMonth, isLeapYear } from "./plain-date.ts";

/** A birthday. The year is optional because people often know the day but not the age. */
export interface Birthday {
  month: number;
  day: number;
  year?: number | undefined;
}

/**
 * When a 29 February birthday is celebrated in a year that has no 29 February. "feb28" keeps it in
 * February, which is the more common habit; "mar1" follows the legal reading in some countries (the
 * day after 28 February). It is a setting because families genuinely differ.
 */
export type LeapDayRule = "feb28" | "mar1";

export type BirthdayProblem = "invalid_date" | "in_future";

/** Checks a birthday typed by a person. A 29 February with no year is fine; with a year, the year must be a leap year. */
export function checkBirthday(birthday: Birthday, today: PlainDate): BirthdayProblem | null {
  const { month, day, year } = birthday;
  if (!Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1) {
    return "invalid_date";
  }
  if (year === undefined) return day <= (month === 2 ? 29 : daysInMonth(2001, month)) ? null : "invalid_date";
  if (!Number.isInteger(year) || year < 1900 || day > daysInMonth(year, month)) return "invalid_date";
  return daysBetween(today, { year, month, day }) > 0 ? "in_future" : null;
}

/** The date a birthday is celebrated in a given year, with the leap-day rule applied. */
export function occurrenceIn(birthday: Birthday, year: number, rule: LeapDayRule): PlainDate {
  if (birthday.month === 2 && birthday.day === 29 && !isLeapYear(year)) {
    return rule === "feb28" ? { year, month: 2, day: 28 } : { year, month: 3, day: 1 };
  }
  return { year, month: birthday.month, day: birthday.day };
}

/** The next time the birthday is celebrated, counting today itself. */
export function nextOccurrence(birthday: Birthday, today: PlainDate, rule: LeapDayRule): PlainDate {
  const thisYear = occurrenceIn(birthday, today.year, rule);
  return daysBetween(today, thisYear) >= 0 ? thisYear : occurrenceIn(birthday, today.year + 1, rule);
}

/** 0 on the day itself. */
export function daysUntil(birthday: Birthday, today: PlainDate, rule: LeapDayRule): number {
  return daysBetween(today, nextOccurrence(birthday, today, rule));
}

/**
 * The age reached on a given celebration. It is the difference in years and nothing else: with the
 * "feb28" rule a person born on 29 February 2000 turns 25 on 28 February 2025.
 */
export function ageOn(birthday: Birthday, occurrence: PlainDate): number | undefined {
  return birthday.year === undefined ? undefined : occurrence.year - birthday.year;
}

/** Ages that get a highlight: the usual coming-of-age and jubilee years, and every round decade. */
export function isMilestone(age: number): boolean {
  return age === 18 || age === 21 || age === 75 || (age >= 10 && age % 10 === 0);
}

/** True when the calendar date is the day the birthday is celebrated in that date's own year. */
export function isCelebratedOn(birthday: Birthday, date: PlainDate, rule: LeapDayRule): boolean {
  const occurrence = occurrenceIn(birthday, date.year, rule);
  return occurrence.month === date.month && occurrence.day === date.day;
}

export interface Upcoming<T> {
  item: T;
  date: PlainDate;
  daysUntil: number;
  /** Undefined when the birth year is not known. */
  turning: number | undefined;
  milestone: boolean;
}

/** Everyone whose next birthday falls within `withinDays` of today, soonest first, then by name order given. */
export function upcomingBirthdays<T extends { birthday: Birthday }>(
  items: readonly T[],
  today: PlainDate,
  withinDays: number,
  rule: LeapDayRule,
): Upcoming<T>[] {
  return items
    .map((item) => {
      const date = nextOccurrence(item.birthday, today, rule);
      const turning = ageOn(item.birthday, date);
      return {
        item,
        date,
        daysUntil: daysBetween(today, date),
        turning,
        milestone: turning !== undefined && isMilestone(turning),
      };
    })
    .filter((entry) => entry.daysUntil <= withinDays)
    .sort((a, b) => a.daysUntil - b.daysUntil);
}
