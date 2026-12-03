import { describe, expect, it } from "vitest";
import { buildDrafts, detectDateOrder, guessMapping, parseCsv, parseDateCell } from "../src/import/csv.ts";

describe("reading CSV text", () => {
  it.each([
    {
      name: "plain commas",
      text: "name,birthday\nMira,1996-12-04\n",
      rows: [
        ["name", "birthday"],
        ["Mira", "1996-12-04"],
      ],
    },
    {
      name: "Windows line endings and a byte-order mark",
      text: "\uFEFFname,birthday\r\nMira,1996-12-04\r\n",
      rows: [
        ["name", "birthday"],
        ["Mira", "1996-12-04"],
      ],
    },
    {
      name: "semicolons",
      text: "name;birthday\nMira;04/12/1996",
      rows: [
        ["name", "birthday"],
        ["Mira", "04/12/1996"],
      ],
    },
    {
      name: "tabs",
      text: "name\tbirthday\nMira\t04/12/1996",
      rows: [
        ["name", "birthday"],
        ["Mira", "04/12/1996"],
      ],
    },
    {
      name: "a comma inside quotes",
      text: 'name,notes\n"Rao, Dev","likes tea, chess"',
      rows: [
        ["name", "notes"],
        ["Rao, Dev", "likes tea, chess"],
      ],
    },
    {
      name: "a doubled quote inside quotes",
      text: 'name\n"Leo ""the Lion"" Baptiste"',
      rows: [["name"], ['Leo "the Lion" Baptiste']],
    },
    {
      name: "a line break inside quotes",
      text: 'name,notes\nMira,"line one\nline two"',
      rows: [
        ["name", "notes"],
        ["Mira", "line one\nline two"],
      ],
    },
    {
      name: "blank lines and padded cells",
      text: "name , birthday\n\n  Mira , 1996-12-04 \n\n",
      rows: [
        ["name", "birthday"],
        ["Mira", "1996-12-04"],
      ],
    },
    {
      name: "no trailing newline and an empty last cell",
      text: "name,notes\nMira,",
      rows: [
        ["name", "notes"],
        ["Mira", ""],
      ],
    },
    {
      name: "a comma-separated file whose quoted header holds a semicolon",
      text: '"name; full",birthday\nMira,1996-12-04',
      rows: [
        ["name; full", "birthday"],
        ["Mira", "1996-12-04"],
      ],
    },
  ])("handles $name", ({ text, rows }) => {
    expect(parseCsv(text)).toEqual(rows);
  });
});

describe("guessing the column mapping", () => {
  it.each([
    {
      headers: ["Name", "Birthday", "Relationship", "Interests", "Notes"],
      mapping: { name: 0, birthday: 1, relationship: 2, interests: 3, notes: 4 },
    },
    {
      headers: ["Date of birth", "Full Name", "Group", "Hobbies"],
      mapping: { name: 1, birthday: 0, relationship: 2, interests: 3, notes: null },
    },
    {
      headers: ["first_name", "DOB", "comment"],
      mapping: { name: 0, birthday: 1, relationship: null, interests: null, notes: 2 },
    },
    {
      // A specific header wins over a bare "date" column.
      headers: ["date", "name", "birth-date"],
      mapping: { name: 1, birthday: 2, relationship: null, interests: null, notes: null },
    },
    {
      headers: ["A", "B"],
      mapping: { name: null, birthday: null, relationship: null, interests: null, notes: null },
    },
  ])("$headers", ({ headers, mapping }) => {
    expect(guessMapping(headers)).toEqual(mapping);
  });
});

describe("reading a date cell", () => {
  it.each([
    { text: "1996-12-04", order: "dmy" as const, expected: { year: 1996, month: 12, day: 4 } },
    { text: "--02-29", order: "dmy" as const, expected: { month: 2, day: 29 } },
    { text: "04/12/1996", order: "dmy" as const, expected: { year: 1996, month: 12, day: 4 } },
    { text: "04/12/1996", order: "mdy" as const, expected: { year: 1996, month: 4, day: 12 } },
    { text: "4.12.96", order: "dmy" as const, expected: { year: 1996, month: 12, day: 4 } },
    { text: "4-12-08", order: "dmy" as const, expected: { year: 2008, month: 12, day: 4 } },
    { text: "12/25", order: "mdy" as const, expected: { month: 12, day: 25 } },
    { text: "25/12", order: "dmy" as const, expected: { month: 12, day: 25 } },
    { text: "17 May 1990", order: "mdy" as const, expected: { year: 1990, month: 5, day: 17 } },
    { text: "May 17, 1990", order: "dmy" as const, expected: { year: 1990, month: 5, day: 17 } },
    { text: "3rd September", order: "dmy" as const, expected: { month: 9, day: 3 } },
    { text: "Sept 3", order: "dmy" as const, expected: { month: 9, day: 3 } },
    { text: " 1 jan 2001 ", order: "dmy" as const, expected: { year: 2001, month: 1, day: 1 } },
  ])("$text ($order)", ({ text, order, expected }) => {
    expect(parseDateCell(text, order, 2026)).toEqual(expected);
  });

  it.each(["", "soon", "17 Smarch 1990", "1996/12/04/01", "12", "Mayday 4"])("gives up on %j", (text) => {
    expect(parseDateCell(text, "dmy", 2026)).toBeNull();
  });

  it("puts a two-digit year in the past", () => {
    expect(parseDateCell("1/1/26", "dmy", 2026)?.year).toBe(2026);
    expect(parseDateCell("1/1/27", "dmy", 2026)?.year).toBe(1927);
  });
});

describe("working out the date order", () => {
  it.each([
    { cells: ["03/04/1990", "25/12/1988"], order: "dmy" },
    { cells: ["03/04/1990", "12/25/1988"], order: "mdy" },
    { cells: ["1990-04-03", "May 4"], order: "dmy" },
    { cells: ["03/04/1990", "05/06"], order: "dmy" },
  ])("$cells -> $order", ({ cells, order }) => {
    expect(detectDateOrder(cells)).toBe(order);
  });
});

describe("turning rows into people", () => {
  const today = { year: 2026, month: 12, day: 4 };
  const mapping = { name: 0, birthday: 1, relationship: 2, interests: 3, notes: 4 };
  const options = { order: "dmy" as const, today, remindDaysBefore: 5, firstLine: 2 };

  it("maps each column and applies the defaults", () => {
    const { people, problems } = buildDrafts(
      [["Mira Solanki", "04/12/1996", "Best friend", "jazz; gardening; jazz", "Loves peonies"]],
      mapping,
      options,
    );
    expect(problems).toEqual([]);
    expect(people).toEqual([
      {
        name: "Mira Solanki",
        birthday: { year: 1996, month: 12, day: 4 },
        relationship: "friend",
        interests: ["jazz", "gardening"],
        notes: "Loves peonies",
        avatar: { kind: "initials", color: "rose" },
        remindDaysBefore: 5,
      },
    ]);
  });

  it.each([
    ["family", "family"],
    ["Grandmother", "family"],
    ["work", "colleague"],
    ["Co-worker", "colleague"],
    ["", "other"],
    ["neighbour", "other"],
  ])("reads the relationship %j as %s", (text, expected) => {
    const { people } = buildDrafts([["Ana", "1/2/1990", text, "", ""]], mapping, options);
    expect(people[0]?.relationship).toBe(expected);
  });

  it("skips bad rows and says which line and why", () => {
    const { people, problems } = buildDrafts(
      [
        ["Good", "1/2/1990", "", "", ""],
        ["", "1/2/1990", "", "", ""],
        ["No Date", "", "", "", ""],
        ["Bad Date", "31/02/1990", "", "", ""],
        ["Words", "next week", "", "", ""],
        ["Future", "05/12/2026", "", "", ""],
        ["x".repeat(61), "1/2/1990", "", "", ""],
        ["Leap", "29/02", "", "", ""],
      ],
      mapping,
      options,
    );
    expect(people.map((p) => p.name)).toEqual(["Good", "Leap"]);
    expect(problems).toEqual([
      { line: 3, reason: "no name" },
      { line: 4, reason: "no birthday" },
      { line: 5, reason: '"31/02/1990" is not a date' },
      { line: 6, reason: '"next week" is not a date' },
      { line: 7, reason: '"05/12/2026" is in the future' },
      { line: 8, reason: "the name is longer than 60 characters" },
    ]);
  });

  it("works when optional columns are not mapped, and caps tags and notes", () => {
    const { people } = buildDrafts(
      [["Ana", "March 3", "a|b|c|d|e|f|g|h|i|j", "n".repeat(1500)]],
      { name: 0, birthday: 1, relationship: null, interests: 2, notes: 3 },
      options,
    );
    expect(people[0]).toMatchObject({ relationship: "other", birthday: { month: 3, day: 3 } });
    expect(people[0]?.interests).toHaveLength(8);
    expect(people[0]?.notes).toHaveLength(1000);
  });

  it("reads the same cell differently when the order is switched", () => {
    const row = [["Ana", "03/04/1990", "", "", ""]];
    expect(buildDrafts(row, mapping, options).people[0]?.birthday).toMatchObject({ day: 3, month: 4 });
    expect(buildDrafts(row, mapping, { ...options, order: "mdy" }).people[0]?.birthday).toMatchObject({
      day: 4,
      month: 3,
    });
  });
});
