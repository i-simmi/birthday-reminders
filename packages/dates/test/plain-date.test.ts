import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  dayOfWeek,
  daysBetween,
  isLeapYear,
  monthGrid,
  toIsoDate,
  todayIn,
} from "../src/index.ts";

const d = (year: number, month: number, day: number) => ({ year, month, day });

describe("leap years", () => {
  it.each([
    [2024, true],
    [2025, false],
    [2000, true],
    [1900, false],
    [2100, false],
    [2400, true],
  ])("%i -> %s", (year, expected) => {
    expect(isLeapYear(year)).toBe(expected);
  });
});

describe("day arithmetic", () => {
  it.each([
    { from: d(2026, 12, 31), to: d(2027, 1, 1), days: 1 },
    { from: d(2024, 2, 28), to: d(2024, 3, 1), days: 2 },
    { from: d(2025, 2, 28), to: d(2025, 3, 1), days: 1 },
    // Clocks change on these weekends in Europe and the US; a day is still one day.
    { from: d(2026, 3, 28), to: d(2026, 3, 30), days: 2 },
    { from: d(2026, 10, 31), to: d(2026, 11, 2), days: 2 },
    { from: d(2026, 5, 10), to: d(2026, 5, 3), days: -7 },
  ])("$from.year-$from.month-$from.day to $to.year-$to.month-$to.day is $days days", ({ from, to, days }) => {
    expect(daysBetween(from, to)).toBe(days);
    expect(addDays(from, days)).toEqual(to);
  });

  it("knows the weekday of a date", () => {
    expect(dayOfWeek(d(2026, 12, 4))).toBe(5);
    expect(dayOfWeek(d(2024, 2, 29))).toBe(4);
  });

  it("pads the ISO form", () => {
    expect(toIsoDate(d(2026, 3, 9))).toBe("2026-03-09");
  });
});

describe("today in a time zone", () => {
  it.each([
    // One instant, three calendar dates.
    { now: "2026-03-01T04:30:00Z", zone: "America/Los_Angeles", expected: d(2026, 2, 28) },
    { now: "2026-03-01T04:30:00Z", zone: "Asia/Kolkata", expected: d(2026, 3, 1) },
    { now: "2026-03-01T04:30:00Z", zone: "UTC", expected: d(2026, 3, 1) },
    // New Year arrives in Auckland while it is still the morning of the 31st in London.
    { now: "2026-12-31T11:30:00Z", zone: "Pacific/Auckland", expected: d(2027, 1, 1) },
    { now: "2026-12-31T11:30:00Z", zone: "Europe/London", expected: d(2026, 12, 31) },
    // 29 February exists in Tokyo before it does in New York.
    { now: "2028-02-28T16:00:00Z", zone: "Asia/Tokyo", expected: d(2028, 2, 29) },
    { now: "2028-02-28T16:00:00Z", zone: "America/New_York", expected: d(2028, 2, 28) },
    // Half-hour offsets and the hour lost to daylight saving.
    { now: "2026-06-30T18:29:59Z", zone: "Asia/Kolkata", expected: d(2026, 6, 30) },
    { now: "2026-06-30T18:30:00Z", zone: "Asia/Kolkata", expected: d(2026, 7, 1) },
    { now: "2026-03-08T09:59:00Z", zone: "America/Los_Angeles", expected: d(2026, 3, 8) },
  ])("$now in $zone", ({ now, zone, expected }) => {
    expect(todayIn(zone, new Date(now))).toEqual(expected);
  });
});

describe("month grid", () => {
  it("starts December 2026 on the Monday before the 1st when weeks start on Monday", () => {
    const weeks = monthGrid(2026, 12, 1);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]![0]).toEqual(d(2026, 11, 30));
    expect(weeks[4]![6]).toEqual(d(2027, 1, 3));
  });

  it("starts on Sunday when asked to", () => {
    const weeks = monthGrid(2026, 12, 0);
    expect(weeks[0]![0]).toEqual(d(2026, 11, 29));
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });

  it("fits February 2026 into exactly four rows from a Sunday start", () => {
    expect(monthGrid(2026, 2, 0)).toHaveLength(4);
  });

  it("needs six rows for a 31-day month that starts late in the week", () => {
    expect(monthGrid(2026, 8, 1)).toHaveLength(6);
  });
});

describe("adding months", () => {
  it.each([
    { from: d(2026, 12, 4), months: 1, to: d(2027, 1, 4) },
    { from: d(2026, 1, 15), months: -1, to: d(2025, 12, 15) },
    { from: d(2026, 1, 31), months: 1, to: d(2026, 2, 28) },
    { from: d(2028, 1, 31), months: 1, to: d(2028, 2, 29) },
    { from: d(2028, 2, 29), months: 12, to: d(2029, 2, 28) },
    { from: d(2026, 5, 31), months: -15, to: d(2025, 2, 28) },
    { from: d(2026, 3, 10), months: 0, to: d(2026, 3, 10) },
  ])("$from.year-$from.month-$from.day plus $months", ({ from, months, to }) => {
    expect(addMonths(from, months)).toEqual(to);
  });
});
