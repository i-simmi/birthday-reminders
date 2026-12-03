import { type PlainDate, addDays } from "@birthday/dates";
import type { Person } from "./schema.ts";

interface DemoPerson {
  name: string;
  /** Days from today to the next birthday, so the demo always has someone today and a full month ahead. */
  inDays: number;
  /** The age they turn on that birthday; undefined leaves the birth year out. */
  turning?: number;
  relationship: Person["relationship"];
  interests: string[];
  notes: string;
  color: Extract<Person["avatar"], { kind: "initials" }>["color"];
  remindDaysBefore: number;
}

// Invented people. None of them is modelled on anyone, and none has a photo.
const DEMO: readonly DemoPerson[] = [
  {
    name: "Mira Solanki",
    inDays: 0,
    turning: 30,
    relationship: "friend",
    interests: ["gardening", "jazz", "baking"],
    notes: "Allergic to lilies. Loves peonies.",
    color: "rose",
    remindDaysBefore: 3,
  },
  {
    name: "Tomás Rivera",
    inDays: 2,
    turning: 41,
    relationship: "colleague",
    interests: ["cycling", "coffee"],
    notes: "Sits two desks down. Oat milk flat white.",
    color: "amber",
    remindDaysBefore: 1,
  },
  {
    name: "Elodie Marchand",
    inDays: 5,
    turning: 27,
    relationship: "friend",
    interests: ["photography", "hiking"],
    notes: "",
    color: "sky",
    remindDaysBefore: 3,
  },
  {
    name: "Kofi Mensah",
    inDays: 9,
    turning: 18,
    relationship: "family",
    interests: ["football", "gaming"],
    notes: "Cousin. Wants to study architecture.",
    color: "lime",
    remindDaysBefore: 7,
  },
  {
    name: "Grandma Ines",
    inDays: 16,
    turning: 75,
    relationship: "family",
    interests: ["knitting", "tea", "poetry"],
    notes: "Call in the morning, she naps after lunch.",
    color: "violet",
    remindDaysBefore: 7,
  },
  {
    name: "Hana Sato",
    inDays: 23,
    relationship: "friend",
    interests: ["pottery", "film"],
    notes: "Never says which year.",
    color: "teal",
    remindDaysBefore: 3,
  },
  {
    name: "Jonas Lindqvist",
    inDays: 31,
    turning: 50,
    relationship: "colleague",
    interests: ["running", "chess"],
    notes: "",
    color: "slate",
    remindDaysBefore: 2,
  },
  {
    name: "Noor Rahman",
    inDays: 44,
    turning: 33,
    relationship: "friend",
    interests: ["cooking", "travel"],
    notes: "Moved to Lisbon last spring.",
    color: "amber",
    remindDaysBefore: 5,
  },
  {
    name: "Leo Baptiste",
    inDays: 58,
    turning: 6,
    relationship: "family",
    interests: ["dinosaurs", "drawing"],
    notes: "Nephew. Size 6 shoes by now.",
    color: "sky",
    remindDaysBefore: 10,
  },
  {
    name: "Ingrid Olsen",
    inDays: 75,
    turning: 62,
    relationship: "other",
    interests: ["gardening", "birds"],
    notes: "Neighbour who waters the plants.",
    color: "lime",
    remindDaysBefore: 3,
  },
  {
    name: "Dev Malhotra",
    inDays: 120,
    turning: 21,
    relationship: "family",
    interests: ["guitar", "cricket"],
    notes: "",
    color: "teal",
    remindDaysBefore: 3,
  },
  {
    name: "Clara Whitfield",
    inDays: 200,
    turning: 38,
    relationship: "colleague",
    interests: ["yoga", "reading"],
    notes: "",
    color: "rose",
    remindDaysBefore: 1,
  },
];

/**
 * The demo list, with birthdays placed relative to today. Ids are fixed, so loading the demo twice
 * updates the same twelve people instead of adding twelve more. One extra person has a 29 February
 * birthday, to show the leap-day rule.
 */
export function demoPeople(today: PlainDate): Person[] {
  const people = DEMO.map((demo, index): Person => {
    let date = addDays(today, demo.inDays);
    // The leap-day example below is the only 29 February in the demo.
    if (date.month === 2 && date.day === 29) date = addDays(date, 1);
    return {
      id: `demo-${index + 1}`,
      name: demo.name,
      birthday: {
        month: date.month,
        day: date.day,
        ...(demo.turning === undefined ? {} : { year: date.year - demo.turning }),
      },
      relationship: demo.relationship,
      interests: demo.interests,
      notes: demo.notes,
      avatar: { kind: "initials", color: demo.color },
      remindDaysBefore: demo.remindDaysBefore,
      createdAt: index + 1,
    };
  });
  people.push({
    id: "demo-leap",
    name: "Felix Brandt",
    birthday: { month: 2, day: 29, year: 1996 },
    relationship: "friend",
    interests: ["climbing", "vinyl"],
    notes: "Born on 29 February. Insists he is still a child.",
    avatar: { kind: "initials", color: "violet" },
    remindDaysBefore: 3,
    createdAt: DEMO.length + 1,
  });
  return people;
}
