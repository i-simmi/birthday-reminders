import { isCelebratedOn } from "@birthday/dates";
import { describe, expect, it } from "vitest";
import { demoPeople } from "../src/people/demo.ts";
import { formatDate, formatDaysUntil, formatLongDate } from "../src/people/format.ts";
import { allTags, filterPeople, sortPeople } from "../src/people/query.ts";
import { PersonSchema } from "../src/people/schema.ts";
import { makePerson } from "./people.ts";

const today = { year: 2026, month: 12, day: 4 };
const everyone = { search: "", relationship: "all", tag: "all" } as const;

const people = [
  makePerson({
    name: "Élodie",
    birthday: { month: 12, day: 9, year: 1999 },
    interests: ["hiking"],
    notes: "",
  }),
  makePerson({ name: "anil", birthday: { month: 12, day: 3 }, relationship: "family", notes: "Likes Jazz" }),
  makePerson({ name: "Mira", birthday: { month: 12, day: 4, year: 1996 }, interests: ["jazz", "baking"] }),
  makePerson({ name: "Bo", birthday: { month: 1, day: 2, year: 1950 }, relationship: "colleague" }),
];
const names = (list: { name: string }[]) => list.map((p) => p.name);

describe("filtering people", () => {
  it.each([
    { name: "by name, ignoring case", filter: { ...everyone, search: "MIRA" }, expected: ["Mira"] },
    { name: "by name, ignoring accents", filter: { ...everyone, search: "elodie" }, expected: ["Élodie"] },
    { name: "in notes and interests", filter: { ...everyone, search: "jazz" }, expected: ["anil", "Mira"] },
    { name: "by relationship", filter: { ...everyone, relationship: "family" as const }, expected: ["anil"] },
    { name: "by tag", filter: { ...everyone, tag: "baking" }, expected: ["Mira"] },
    { name: "by search and tag together", filter: { ...everyone, search: "a", tag: "hiking" }, expected: [] },
  ])("$name", ({ filter, expected }) => {
    expect(names(filterPeople(people, filter))).toEqual(expected);
  });

  it("lists each tag once, in order", () => {
    expect(allTags(people)).toEqual(["baking", "hiking", "jazz"]);
  });
});

describe("sorting people", () => {
  it.each([
    // Today first; yesterday's birthday is the furthest away.
    { sort: "next" as const, expected: ["Mira", "Élodie", "Bo", "anil"] },
    { sort: "name" as const, expected: ["anil", "Bo", "Élodie", "Mira"] },
    // No birth year sorts last.
    { sort: "age" as const, expected: ["Bo", "Mira", "Élodie", "anil"] },
    { sort: "recent" as const, expected: ["Bo", "Mira", "anil", "Élodie"] },
  ])("by $sort", ({ sort, expected }) => {
    expect(names(sortPeople(people, sort, today, "feb28"))).toEqual(expected);
  });
});

describe("date formats", () => {
  const date = { year: 1996, month: 12, day: 4 };
  it.each([
    { format: "dmy" as const, full: "4 December 1996", short: "4 December", long: "Friday, 4 December" },
    { format: "mdy" as const, full: "December 4, 1996", short: "December 4", long: "Friday, December 4" },
    { format: "iso" as const, full: "1996-12-04", short: "12-04", long: "Friday, 12-04" },
  ])("$format", ({ format, full, short, long }) => {
    expect(formatDate(date, format)).toBe(full);
    expect(formatDate({ month: 12, day: 4 }, format)).toBe(short);
    expect(formatLongDate(today, format)).toBe(long);
  });

  it("words the distance to a birthday", () => {
    expect([0, 1, 2, 30].map(formatDaysUntil)).toEqual(["Today", "Tomorrow", "In 2 days", "In 30 days"]);
  });
});

describe("demo people", () => {
  it("are valid records with initials avatars only", () => {
    for (const person of demoPeople(today)) {
      expect(PersonSchema.safeParse(person).success).toBe(true);
      expect(person.avatar.kind).toBe("initials");
    }
  });

  it("always include someone whose birthday is today", () => {
    // On 29 February it is the leap-day person; on any other day it is the first one, turning 30.
    for (const day of [today, { year: 2028, month: 2, day: 29 }, { year: 2027, month: 12, day: 31 }]) {
      const celebrating = demoPeople(day).filter((p) => isCelebratedOn(p.birthday, day, "feb28"));
      expect(celebrating).toHaveLength(1);
      expect(day.year - celebrating[0]!.birthday.year!).toBe(day.month === 2 ? 32 : 30);
    }
  });

  it("have exactly one 29 February birthday, whatever today is", () => {
    // From 30 December 2027 the +61 day slot would land on 29 February 2028 if it were not moved.
    for (const day of [today, { year: 2027, month: 12, day: 30 }, { year: 2028, month: 2, day: 29 }]) {
      const leap = demoPeople(day).filter((p) => p.birthday.month === 2 && p.birthday.day === 29);
      expect(leap.map((p) => p.id)).toEqual(["demo-leap"]);
    }
  });
});
