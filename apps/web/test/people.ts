import type { Person } from "../src/people/schema.ts";

let counter = 0;

/** A valid person for tests; pass only the fields the test is about. */
export function makePerson(overrides: Partial<Person> = {}): Person {
  counter += 1;
  return {
    id: `p${counter}`,
    name: `Person ${counter}`,
    birthday: { month: 5, day: 17, year: 1993 },
    relationship: "friend",
    interests: [],
    notes: "",
    avatar: { kind: "initials", color: "teal" },
    remindDaysBefore: 3,
    createdAt: counter,
    ...overrides,
  };
}

let databases = 0;
/** A fresh database name per test, so tests never see each other's rows. */
export const freshDatabaseName = () => `test-db-${++databases}-${Date.now()}`;
