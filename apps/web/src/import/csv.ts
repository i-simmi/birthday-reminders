import { type Birthday, type PlainDate, checkBirthday } from "@birthday/dates";
import { LIMITS, RELATIONSHIPS, type Relationship } from "@birthday/shared";
import { MONTHS } from "../people/format.ts";
import { AVATAR_COLORS, type PersonDraft } from "../people/schema.ts";

/**
 * Splits CSV text into rows of cells. Handles quoted cells, doubled quotes inside them, line breaks
 * inside quotes, CRLF or LF endings and a byte-order mark, and works out whether the file uses
 * commas, semicolons (common where the comma is the decimal mark) or tabs.
 */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(source);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < source.length; index++) {
    const char = source[index] ?? "";
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        cell += '"';
        index++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell === "") quoted = true;
    else if (char === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index++;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((value) => value !== ""));
}

function detectDelimiter(source: string): string {
  const firstLine = source.split(/\r?\n/, 1)[0] ?? "";
  const unquoted = firstLine.replace(/"[^"]*"/g, "");
  const count = (char: string) => unquoted.split(char).length - 1;
  return [",", ";", "\t"].reduce((best, char) => (count(char) > count(best) ? char : best), ",");
}

export const IMPORT_FIELDS = ["name", "birthday", "relationship", "interests", "notes"] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
/** For each field, the column it is read from, or null when the file has no such column. */
export type Mapping = Record<ImportField, number | null>;

const HEADER_WORDS: Record<ImportField, readonly string[]> = {
  name: ["name", "full name", "person", "first name", "nombre", "nom"],
  birthday: ["birthday", "birth date", "birthdate", "date of birth", "dob", "born", "date", "anniversaire"],
  relationship: ["relationship", "relation", "group", "category", "type"],
  interests: ["interests", "interest", "tags", "hobbies", "likes"],
  notes: ["notes", "note", "comments", "comment", "memo"],
};

/** Matches column headers to fields by their usual names. Each column is used once. */
export function guessMapping(headers: readonly string[]): Mapping {
  const normalised = headers.map((header) => header.toLowerCase().replace(/[_-]+/g, " ").trim());
  const used = new Set<number>();
  const mapping = {} as Mapping;
  for (const field of IMPORT_FIELDS) {
    let found: number | null = null;
    // Earlier words are better matches: "birthday" beats a bare "date" column.
    for (const word of HEADER_WORDS[field]) {
      const index = normalised.findIndex((header, column) => header === word && !used.has(column));
      if (index !== -1) {
        found = index;
        break;
      }
    }
    if (found !== null) used.add(found);
    mapping[field] = found;
  }
  return mapping;
}

export type DateOrder = "dmy" | "mdy";

/** 1 to 12 for a month name or an abbreviation of at least three letters ("Sep", "Sept", "September"); 0 otherwise. */
function monthFromWord(word: string): number {
  const lower = word.toLowerCase();
  return lower.length < 3 ? 0 : MONTHS.findIndex((month) => month.toLowerCase().startsWith(lower)) + 1;
}

// "87" means 1987 and "08" means 2008: a two-digit year after this year's would be in the future.
function fullYear(text: string, currentYear: number): number {
  const value = Number(text);
  if (text.length > 2) return value;
  return 2000 + value > currentYear ? 1900 + value : 2000 + value;
}

/**
 * Reads one date cell. Understands 1990-05-17, --05-17 (no year), 17/05/1990, 17.05.90, 17/05,
 * "17 May 1990", "May 17, 1990" and "17 May". `order` settles the all-number forms. Returns null for
 * anything else; the caller reports the row.
 */
export function parseDateCell(text: string, order: DateOrder, currentYear: number): Birthday | null {
  const value = text.trim();
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  if (match) return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };

  match = /^--(\d{1,2})-(\d{1,2})$/.exec(value);
  if (match) return { month: Number(match[1]), day: Number(match[2]) };

  match = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/.exec(value);
  if (match) {
    const [first, second] = [Number(match[1]), Number(match[2])];
    const [day, month] = order === "dmy" ? [first, second] : [second, first];
    return match[3] === undefined ? { month, day } : { month, day, year: fullYear(match[3], currentYear) };
  }

  match = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?(?:,?\s+(\d{4}))?$/.exec(value);
  if (match && monthFromWord(match[2] ?? "") > 0) {
    const date = { month: monthFromWord(match[2] ?? ""), day: Number(match[1]) };
    return match[3] === undefined ? date : { ...date, year: Number(match[3]) };
  }

  match = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?$/.exec(value);
  if (match && monthFromWord(match[1] ?? "") > 0) {
    const date = { month: monthFromWord(match[1] ?? ""), day: Number(match[2]) };
    return match[3] === undefined ? date : { ...date, year: Number(match[3]) };
  }
  return null;
}

/**
 * Looks at the all-number dates in a column to tell 17/05 from 05/17: a first number above 12 can
 * only be a day. When no cell settles it the answer is day-first, and the preview lets the person
 * switch.
 */
export function detectDateOrder(cells: readonly string[]): DateOrder {
  for (const cell of cells) {
    const match = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-]\d{2,4})?$/.exec(cell.trim());
    if (!match) continue;
    if (Number(match[1]) > 12) return "dmy";
    if (Number(match[2]) > 12) return "mdy";
  }
  return "dmy";
}

function readRelationship(text: string): Relationship {
  const value = text.trim().toLowerCase();
  const direct = RELATIONSHIPS.find((relationship) => relationship === value);
  if (direct) return direct;
  if (/friend/.test(value)) return "friend";
  if (/work|colleague|cowork|boss|team/.test(value)) return "colleague";
  if (
    /famil|mother|father|mum|mom|dad|sister|brother|aunt|uncle|cousin|grand|wife|husband|son|daughter/.test(
      value,
    )
  ) {
    return "family";
  }
  return "other";
}

export interface ImportProblem {
  /** The line of the file, counting the header, so it matches what a spreadsheet shows. */
  line: number;
  reason: string;
}

export interface ImportResult {
  people: PersonDraft[];
  problems: ImportProblem[];
}

/** Turns the data rows into people. A row with no name or an unusable date is skipped and reported. */
export function buildDrafts(
  rows: readonly string[][],
  mapping: Mapping,
  options: { order: DateOrder; today: PlainDate; remindDaysBefore: number; firstLine: number },
): ImportResult {
  const people: PersonDraft[] = [];
  const problems: ImportProblem[] = [];
  const cellOf = (row: readonly string[], field: ImportField) => {
    const column = mapping[field];
    return column === null ? "" : (row[column] ?? "");
  };

  rows.forEach((row, index) => {
    const line = options.firstLine + index;
    const name = cellOf(row, "name");
    if (!name) {
      problems.push({ line, reason: "no name" });
      return;
    }
    if (name.length > LIMITS.nameChars) {
      problems.push({ line, reason: `the name is longer than ${LIMITS.nameChars} characters` });
      return;
    }
    const dateText = cellOf(row, "birthday");
    const birthday = parseDateCell(dateText, options.order, options.today.year);
    const problem = birthday ? checkBirthday(birthday, options.today) : "invalid_date";
    if (!birthday || problem) {
      const why = !dateText ? "no birthday" : problem === "in_future" ? "is in the future" : "is not a date";
      problems.push({ line, reason: dateText ? `"${dateText}" ${why}` : why });
      return;
    }
    const interests = cellOf(row, "interests")
      .split(/[;|,]/)
      .map((tag) => tag.trim().slice(0, LIMITS.interestChars))
      .filter(Boolean);
    people.push({
      name,
      birthday,
      relationship: readRelationship(cellOf(row, "relationship")),
      interests: [...new Set(interests)].slice(0, LIMITS.interests),
      notes: cellOf(row, "notes").slice(0, 1000),
      avatar: { kind: "initials", color: AVATAR_COLORS[people.length % AVATAR_COLORS.length] ?? "teal" },
      remindDaysBefore: options.remindDaysBefore,
    });
  });
  return { people, problems };
}
