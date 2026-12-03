import { describe, expect, it } from "vitest";
import { type CalendarPerson, buildCalendar, escapeText, foldLine } from "../src/index.ts";

const now = new Date("2026-12-04T10:15:30Z");
const options = { leapDayRule: "feb28" as const, now };

const mira: CalendarPerson = {
  id: "a1b2",
  name: "Mira Solanki",
  birthday: { month: 5, day: 17, year: 1993 },
  remindDaysBefore: 3,
};

/** Undoes folding and splits into content lines, the way a calendar app reads the file. */
function unfold(ics: string): string[] {
  return ics.replace(/\r\n /g, "").split("\r\n");
}

describe("calendar file", () => {
  it("wraps the events in a VCALENDAR with the required properties", () => {
    const lines = unfold(buildCalendar([mira], options));
    expect(lines.slice(0, 3)).toEqual(["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Birthday Reminders//EN"]);
    expect(lines.at(-2)).toBe("END:VCALENDAR");
    expect(lines.at(-1)).toBe("");
  });

  it("writes an all-day event that starts on the birth date and repeats yearly", () => {
    const lines = unfold(buildCalendar([mira], options));
    expect(lines).toContain("UID:a1b2@birthday-reminders");
    expect(lines).toContain("DTSTAMP:20261204T101530Z");
    expect(lines).toContain("DTSTART;VALUE=DATE:19930517");
    expect(lines).toContain("DTEND;VALUE=DATE:19930518");
    expect(lines).toContain("RRULE:FREQ=YEARLY");
    expect(lines).toContain("SUMMARY:Mira Solanki's birthday");
  });

  it.each([
    { days: 0, triggers: ["TRIGGER:PT9H"] },
    // One day before at 09:00 is 15 hours before the event's midnight start.
    { days: 1, triggers: ["TRIGGER:PT9H", "TRIGGER:-P0DT15H"] },
    { days: 3, triggers: ["TRIGGER:PT9H", "TRIGGER:-P2DT15H"] },
    { days: 14, triggers: ["TRIGGER:PT9H", "TRIGGER:-P13DT15H"] },
  ])("adds alarms for a lead time of $days days", ({ days, triggers }) => {
    const lines = unfold(buildCalendar([{ ...mira, remindDaysBefore: days }], options));
    expect(lines.filter((line) => line.startsWith("TRIGGER:"))).toEqual(triggers);
    expect(lines.filter((line) => line === "BEGIN:VALARM")).toHaveLength(triggers.length);
    expect(lines.filter((line) => line === "ACTION:DISPLAY")).toHaveLength(triggers.length);
  });

  it("uses a leap year as the start when the birth year is unknown", () => {
    const lines = unfold(buildCalendar([{ ...mira, birthday: { month: 2, day: 29 } }], options));
    expect(lines).toContain("DTSTART;VALUE=DATE:20000229");
    expect(lines).toContain("DTEND;VALUE=DATE:20000301");
    expect(lines.some((line) => line.startsWith("DESCRIPTION:Born"))).toBe(false);
  });

  it.each([
    { rule: "feb28" as const, rrule: "RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1" },
    { rule: "mar1" as const, rrule: "RRULE:FREQ=YEARLY;BYYEARDAY=60" },
  ])("makes a 29 February birthday repeat every year under the $rule rule", ({ rule, rrule }) => {
    const leap = { ...mira, birthday: { month: 2, day: 29, year: 1996 } };
    expect(unfold(buildCalendar([leap], { now, leapDayRule: rule }))).toContain(rrule);
  });

  it("crosses the year end for a 31 December birthday", () => {
    const lines = unfold(buildCalendar([{ ...mira, birthday: { month: 12, day: 31, year: 1999 } }], options));
    expect(lines).toContain("DTEND;VALUE=DATE:20000101");
  });

  it("ends every line with CRLF and never leaves a bare line feed", () => {
    const ics = buildCalendar([mira], options);
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });

  it("writes one event per person", () => {
    const ics = buildCalendar([mira, { ...mira, id: "c3", name: "Kofi" }], options);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics.match(/END:VEVENT/g)).toHaveLength(2);
  });
});

describe("text escaping", () => {
  it.each([
    ["Smith, Jo", "Smith\\, Jo"],
    ["a;b", "a\\;b"],
    ["back\\slash", "back\\\\slash"],
    ["two\nlines", "two\\nlines"],
    ["windows\r\nbreak", "windows\\nbreak"],
    ["plain: colon stays", "plain: colon stays"],
  ])("%j", (input, expected) => {
    expect(escapeText(input)).toBe(expected);
  });

  it("escapes a name inside the summary", () => {
    const ics = buildCalendar([{ ...mira, name: "Rao, Dev; Jr" }], options);
    expect(unfold(ics)).toContain("SUMMARY:Rao\\, Dev\\; Jr's birthday");
  });
});

describe("line folding", () => {
  const octets = (line: string) => new TextEncoder().encode(line).length;

  it("leaves a 75-octet line alone and folds a 76-octet one", () => {
    expect(foldLine("x".repeat(75))).toBe("x".repeat(75));
    expect(foldLine("x".repeat(76))).toBe(`${"x".repeat(75)}\r\n x`);
  });

  it("keeps every physical line within 75 octets", () => {
    const folded = foldLine(`SUMMARY:${"long name ".repeat(40)}`);
    for (const line of folded.split("\r\n")) expect(octets(line)).toBeLessThanOrEqual(75);
  });

  it("does not cut a multi-byte character in half", () => {
    const name = "जन्मदिन की शुभकामनाएँ ".repeat(8);
    const folded = foldLine(`SUMMARY:${name}`);
    const lines = folded.split("\r\n");
    expect(lines.length).toBeGreaterThan(2);
    for (const line of lines) expect(octets(line)).toBeLessThanOrEqual(75);
    // Each piece must decode on its own, and joining the pieces gives the text back.
    expect(folded.replace(/\r\n /g, "")).toBe(`SUMMARY:${name}`);
    expect(folded).not.toContain("�");
  });

  it("folds long lines inside a whole calendar", () => {
    const ics = buildCalendar([{ ...mira, name: "Élodie ".repeat(20).trim() }], options);
    for (const line of ics.split("\r\n")) expect(octets(line)).toBeLessThanOrEqual(75);
  });
});
