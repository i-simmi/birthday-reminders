import { describe, expect, it } from "vitest";
import { dueReminders } from "../src/index.ts";

const today = { year: 2026, month: 12, day: 4 };
const person = (id: string, month: number, day: number, remindDaysBefore: number) => ({
  id,
  birthday: { month, day },
  remindDaysBefore,
});

describe("due reminders", () => {
  it("reminds on the day and inside the early window, soonest first", () => {
    const due = dueReminders(
      [
        person("in-3", 12, 7, 3),
        person("today", 12, 4, 7),
        person("in-8", 12, 12, 7),
        person("in-2", 12, 6, 0),
      ],
      today,
      "feb28",
      new Set(),
    );
    expect(due.map((r) => [r.personId, r.kind, r.daysUntil])).toEqual([
      ["today", "on_the_day", 0],
      ["in-3", "ahead", 3],
    ]);
  });

  it("still sends an early reminder that was missed while the app was closed", () => {
    const due = dueReminders([person("p", 12, 5, 7)], today, "feb28", new Set());
    expect(due).toMatchObject([{ kind: "ahead", daysUntil: 1, key: "p|2026-12-05|ahead" }]);
  });

  it("sends each reminder once per birthday", () => {
    const people = [person("p", 12, 4, 3)];
    const first = dueReminders(people, today, "feb28", new Set());
    expect(first).toHaveLength(1);
    expect(dueReminders(people, today, "feb28", new Set(first.map((r) => r.key)))).toEqual([]);
  });

  it("uses a new key the following year", () => {
    const next = dueReminders(
      [person("p", 12, 4, 3)],
      { ...today, year: 2027 },
      "feb28",
      new Set(["p|2026-12-04|on_the_day"]),
    );
    expect(next.map((r) => r.key)).toEqual(["p|2027-12-04|on_the_day"]);
  });

  it("follows the leap-day rule", () => {
    const leap = [person("leap", 2, 29, 0)];
    expect(dueReminders(leap, { year: 2026, month: 2, day: 28 }, "feb28", new Set())).toHaveLength(1);
    expect(dueReminders(leap, { year: 2026, month: 2, day: 28 }, "mar1", new Set())).toHaveLength(0);
    expect(dueReminders(leap, { year: 2026, month: 3, day: 1 }, "mar1", new Set())).toHaveLength(1);
  });
});
