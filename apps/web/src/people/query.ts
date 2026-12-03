import { type LeapDayRule, type PlainDate, daysUntil } from "@birthday/dates";
import type { Relationship } from "@birthday/shared";
import type { Person } from "./schema.ts";

export const SORTS = ["next", "name", "age", "recent"] as const;
export type Sort = (typeof SORTS)[number];
export const SORT_LABELS: Record<Sort, string> = {
  next: "Next birthday",
  name: "Name",
  age: "Oldest first",
  recent: "Recently added",
};

export interface PeopleFilter {
  search: string;
  relationship: Relationship | "all";
  /** An interest tag, or "all". */
  tag: string;
}

/** Search matches the name, the notes and the interest tags, ignoring case and accents. */
export function filterPeople(people: readonly Person[], filter: PeopleFilter): Person[] {
  const fold = (text: string) =>
    text
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();
  const needle = fold(filter.search.trim());
  return people.filter((person) => {
    if (filter.relationship !== "all" && person.relationship !== filter.relationship) return false;
    if (filter.tag !== "all" && !person.interests.includes(filter.tag)) return false;
    if (!needle) return true;
    return [person.name, person.notes, ...person.interests].some((text) => fold(text).includes(needle));
  });
}

export function sortPeople(
  people: readonly Person[],
  sort: Sort,
  today: PlainDate,
  rule: LeapDayRule,
): Person[] {
  const byName = (a: Person, b: Person) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  const sorted = [...people];
  switch (sort) {
    case "name":
      return sorted.sort(byName);
    case "recent":
      return sorted.sort((a, b) => b.createdAt - a.createdAt);
    case "age": {
      // People with no birth year go last; among the rest, the earliest date of birth is the oldest.
      const born = ({ birthday }: Person) =>
        birthday.year === undefined ? Infinity : birthday.year * 10_000 + birthday.month * 100 + birthday.day;
      return sorted.sort((a, b) => born(a) - born(b) || byName(a, b));
    }
    case "next":
      return sorted.sort(
        (a, b) => daysUntil(a.birthday, today, rule) - daysUntil(b.birthday, today, rule) || byName(a, b),
      );
  }
}

/** Every interest tag in use, alphabetical, for the tag filter. */
export function allTags(people: readonly Person[]): string[] {
  return [...new Set(people.flatMap((person) => person.interests))].sort((a, b) => a.localeCompare(b));
}
