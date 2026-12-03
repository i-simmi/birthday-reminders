import { describe, expect, it } from "vitest";
import {
  type Birthday,
  type LeapDayRule,
  ageOn,
  checkBirthday,
  daysUntil,
  isCelebratedOn,
  isMilestone,
  nextOccurrence,
  upcomingBirthdays,
} from "../src/index.ts";

const d = (year: number, month: number, day: number) => ({ year, month, day });

interface Case {
  name: string;
  birthday: Birthday;
  today: ReturnType<typeof d>;
  rule?: LeapDayRule;
  next: ReturnType<typeof d>;
  days: number;
  turning?: number;
}

const cases: Case[] = [
  {
    name: "a birthday later this year",
    birthday: { month: 12, day: 25, year: 1990 },
    today: d(2026, 12, 4),
    next: d(2026, 12, 25),
    days: 21,
    turning: 36,
  },
  {
    name: "a birthday today counts as today, not next year",
    birthday: { month: 12, day: 4, year: 2008 },
    today: d(2026, 12, 4),
    next: d(2026, 12, 4),
    days: 0,
    turning: 18,
  },
  {
    name: "a birthday yesterday rolls to next year",
    birthday: { month: 12, day: 3, year: 1986 },
    today: d(2026, 12, 4),
    next: d(2027, 12, 3),
    days: 364,
    turning: 41,
  },
  {
    name: "a birthday across the year boundary",
    birthday: { month: 1, day: 2, year: 1977 },
    today: d(2026, 12, 30),
    next: d(2027, 1, 2),
    days: 3,
    turning: 50,
  },
  {
    name: "1 January seen from 31 December",
    birthday: { month: 1, day: 1 },
    today: d(2026, 12, 31),
    next: d(2027, 1, 1),
    days: 1,
  },
  {
    name: "yesterday's birthday when next year is a leap year",
    birthday: { month: 3, day: 1, year: 2000 },
    today: d(2027, 3, 2),
    next: d(2028, 3, 1),
    days: 365,
    turning: 28,
  },
  {
    name: "29 February in a leap year is the 29th",
    birthday: { month: 2, day: 29, year: 2000 },
    today: d(2028, 2, 1),
    next: d(2028, 2, 29),
    days: 28,
    turning: 28,
  },
  {
    name: "29 February in a common year falls on the 28th by default",
    birthday: { month: 2, day: 29, year: 2000 },
    today: d(2026, 2, 1),
    rule: "feb28",
    next: d(2026, 2, 28),
    days: 27,
    turning: 26,
  },
  {
    name: "29 February in a common year falls on 1 March with the other rule",
    birthday: { month: 2, day: 29, year: 2000 },
    today: d(2026, 2, 1),
    rule: "mar1",
    next: d(2026, 3, 1),
    days: 28,
    turning: 26,
  },
  {
    name: "on 28 February of a common year the leap-day birthday is today",
    birthday: { month: 2, day: 29, year: 1996 },
    today: d(2026, 2, 28),
    rule: "feb28",
    next: d(2026, 2, 28),
    days: 0,
    turning: 30,
  },
  {
    name: "on 28 February with the 1 March rule it is tomorrow",
    birthday: { month: 2, day: 29, year: 1996 },
    today: d(2026, 2, 28),
    rule: "mar1",
    next: d(2026, 3, 1),
    days: 1,
    turning: 30,
  },
  {
    name: "after 28 February of a common year the next one is the real 29th two years on",
    birthday: { month: 2, day: 29 },
    today: d(2027, 3, 1),
    rule: "feb28",
    next: d(2028, 2, 29),
    days: 365,
  },
  {
    name: "on 1 March 2027 with the 1 March rule it is today",
    birthday: { month: 2, day: 29 },
    today: d(2027, 3, 1),
    rule: "mar1",
    next: d(2027, 3, 1),
    days: 0,
  },
  {
    name: "a baby born today turns 0 today",
    birthday: { month: 12, day: 4, year: 2026 },
    today: d(2026, 12, 4),
    next: d(2026, 12, 4),
    days: 0,
    turning: 0,
  },
];

describe("next occurrence, days until and age", () => {
  it.each(cases)("$name", ({ birthday, today, rule = "feb28", next, days, turning }) => {
    const occurrence = nextOccurrence(birthday, today, rule);
    expect(occurrence).toEqual(next);
    expect(daysUntil(birthday, today, rule)).toBe(days);
    expect(ageOn(birthday, occurrence)).toBe(turning);
  });
});

describe("celebrated on a calendar date", () => {
  it.each([
    { birthday: { month: 2, day: 29 }, date: d(2026, 2, 28), rule: "feb28" as const, expected: true },
    { birthday: { month: 2, day: 29 }, date: d(2026, 3, 1), rule: "feb28" as const, expected: false },
    { birthday: { month: 2, day: 29 }, date: d(2026, 3, 1), rule: "mar1" as const, expected: true },
    { birthday: { month: 2, day: 29 }, date: d(2028, 2, 28), rule: "feb28" as const, expected: false },
    { birthday: { month: 2, day: 29 }, date: d(2028, 2, 29), rule: "mar1" as const, expected: true },
    // Someone really born on 28 February is not moved by either rule.
    { birthday: { month: 2, day: 28 }, date: d(2028, 2, 28), rule: "mar1" as const, expected: true },
  ])("$birthday.day/$birthday.month on $date.year-$date.month-$date.day ($rule)", (c) => {
    expect(isCelebratedOn(c.birthday, c.date, c.rule)).toBe(c.expected);
  });
});

describe("milestones", () => {
  it.each([10, 18, 20, 21, 30, 40, 50, 60, 70, 75, 80, 90, 100, 110])("%i is a milestone", (age) => {
    expect(isMilestone(age)).toBe(true);
  });

  it.each([0, 1, 5, 16, 19, 25, 33, 65, 99])("%i is not", (age) => {
    expect(isMilestone(age)).toBe(false);
  });
});

describe("checking a typed birthday", () => {
  const today = d(2026, 12, 4);
  it.each([
    { birthday: { month: 2, day: 29 }, problem: null },
    { birthday: { month: 2, day: 29, year: 2024 }, problem: null },
    { birthday: { month: 2, day: 29, year: 2023 }, problem: "invalid_date" },
    { birthday: { month: 2, day: 30 }, problem: "invalid_date" },
    { birthday: { month: 4, day: 31 }, problem: "invalid_date" },
    { birthday: { month: 13, day: 1 }, problem: "invalid_date" },
    { birthday: { month: 6, day: 0 }, problem: "invalid_date" },
    { birthday: { month: 12, day: 4, year: 2026 }, problem: null },
    { birthday: { month: 12, day: 5, year: 2026 }, problem: "in_future" },
    { birthday: { month: 1, day: 1, year: 1850 }, problem: "invalid_date" },
  ])("$birthday -> $problem", ({ birthday, problem }) => {
    expect(checkBirthday(birthday, today)).toBe(problem);
  });
});

describe("upcoming birthdays", () => {
  const people = [
    { name: "far", birthday: { month: 6, day: 1, year: 1990 } },
    { name: "new year", birthday: { month: 1, day: 3, year: 1987 } },
    { name: "today", birthday: { month: 12, day: 4, year: 2005 } },
    { name: "soon", birthday: { month: 12, day: 20 } },
  ];

  it("keeps the window, sorts soonest first and marks milestones", () => {
    const list = upcomingBirthdays(people, d(2026, 12, 4), 30, "feb28");
    expect(list.map((entry) => [entry.item.name, entry.daysUntil, entry.turning, entry.milestone])).toEqual([
      ["today", 0, 21, true],
      ["soon", 16, undefined, false],
      ["new year", 30, 40, true],
    ]);
  });
});
