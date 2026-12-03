import ICAL from "ical.js";
import { describe, expect, it } from "vitest";
import { type LeapDayRule, buildCalendar } from "../src/index.ts";

// A second opinion: an independent RFC 5545 parser reads the file and expands the yearly rule.

function occurrences(ics: string, from: number, count: number): string[] {
  const calendar = new ICAL.Component(ICAL.parse(ics) as unknown[]);
  const vevent = calendar.getFirstSubcomponent("vevent");
  if (!vevent) throw new Error("no VEVENT in the file");
  const iterator = new ICAL.Event(vevent).iterator();
  const dates: string[] = [];
  for (let next = iterator.next(); dates.length < count; next = iterator.next()) {
    if (next.year >= from) dates.push(next.toString());
  }
  return dates;
}

const person = (month: number, day: number, year?: number) => ({
  id: "p1",
  name: "Felix Brandt, Jr; the \\ second",
  birthday: { month, day, year },
  remindDaysBefore: 7,
});
const build = (p: ReturnType<typeof person>, leapDayRule: LeapDayRule = "feb28") =>
  buildCalendar([p], { leapDayRule, now: new Date("2026-12-04T10:00:00Z") });

describe("the file read back by ical.js", () => {
  it("repeats an ordinary birthday on the same date every year", () => {
    expect(occurrences(build(person(5, 17, 1993)), 2026, 3)).toEqual([
      "2026-05-17",
      "2027-05-17",
      "2028-05-17",
    ]);
  });

  it("puts a 29 February birthday on the last day of February under the feb28 rule", () => {
    expect(occurrences(build(person(2, 29, 1996)), 2026, 4)).toEqual([
      "2026-02-28",
      "2027-02-28",
      "2028-02-29",
      "2029-02-28",
    ]);
  });

  it("puts it on 1 March in common years under the mar1 rule", () => {
    expect(occurrences(build(person(2, 29), "mar1"), 2026, 4)).toEqual([
      "2026-03-01",
      "2027-03-01",
      "2028-02-29",
      "2029-03-01",
    ]);
  });

  it("round-trips an escaped summary and both alarms", () => {
    const calendar = new ICAL.Component(ICAL.parse(build(person(5, 17, 1993))) as unknown[]);
    const vevent = calendar.getFirstSubcomponent("vevent");
    expect(vevent?.getFirstPropertyValue("summary")).toBe("Felix Brandt, Jr; the \\ second's birthday");
    const triggers = vevent
      ?.getAllSubcomponents("valarm")
      .map((a) => String(a.getFirstPropertyValue("trigger")));
    expect(triggers).toEqual(["PT9H", "-P6DT15H"]);
  });
});
