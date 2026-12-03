import { type PlainDate, dayOfWeek } from "@birthday/dates";
import type { Birthday } from "@birthday/dates";
import type { Settings } from "./schema.ts";

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;
export const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const monthName = (month: number) => MONTHS[month - 1] ?? "";
export const shortMonth = (month: number) => monthName(month).slice(0, 3);

const pad = (value: number) => String(value).padStart(2, "0");

/** A date in the format chosen in Settings. The year is left out when it is not known or not wanted. */
export function formatDate(
  date: { month: number; day: number; year?: number | undefined },
  format: Settings["dateFormat"],
): string {
  const { day, month, year } = date;
  if (format === "iso")
    return year === undefined ? `${pad(month)}-${pad(day)}` : `${year}-${pad(month)}-${pad(day)}`;
  if (format === "mdy") return `${monthName(month)} ${day}${year === undefined ? "" : `, ${year}`}`;
  return `${day} ${monthName(month)}${year === undefined ? "" : ` ${year}`}`;
}

export const formatBirthday = (birthday: Birthday, format: Settings["dateFormat"]) =>
  formatDate(birthday, format);

/** "Friday, 4 December" */
export function formatLongDate(date: PlainDate, format: Settings["dateFormat"]): string {
  return `${WEEKDAYS[dayOfWeek(date)] ?? ""}, ${formatDate({ month: date.month, day: date.day }, format)}`;
}

export function formatDaysUntil(days: number): string {
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

/** "turns 40", "born today", or nothing when the year is not known. */
export function formatTurning(turning: number | undefined): string | undefined {
  if (turning === undefined) return undefined;
  return turning === 0 ? "born today" : `turns ${turning}`;
}
