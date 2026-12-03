import {
  DEFAULT_SETTINGS,
  type Person,
  PersonSchema,
  type Settings,
  SettingsSchema,
} from "../people/schema.ts";
import { type Database, openDatabase } from "./idb.ts";

interface Stores {
  people: Person;
  /** Small named values: the settings object and the keys of reminders already shown. */
  meta: unknown;
}

const SETTINGS_KEY = "settings";
const SENT_KEY = "sent-reminders";

export interface Store {
  listPeople(): Promise<Person[]>;
  savePerson(person: Person): Promise<void>;
  removePerson(id: string): Promise<void>;
  /** Swaps the whole list in one transaction; an import that fails half-way leaves the old list. */
  replacePeople(people: Person[]): Promise<void>;
  addPeople(people: Person[]): Promise<void>;
  loadSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<void>;
  loadSentReminders(): Promise<Set<string>>;
  markRemindersSent(keys: string[]): Promise<void>;
  deleteEverything(): Promise<void>;
  close(): void;
}

function toStore(db: Database<Stores>): Store {
  const loadSent = async () => {
    const stored = await db.get("meta", SENT_KEY);
    return new Set(
      Array.isArray(stored) ? stored.filter((key): key is string => typeof key === "string") : [],
    );
  };

  return {
    async listPeople() {
      // Rows written by an older build, or edited by hand in dev tools, are skipped rather than trusted.
      const rows = await db.getAll("people");
      return rows.flatMap((row) => {
        const parsed = PersonSchema.safeParse(row);
        return parsed.success ? [parsed.data] : [];
      });
    },
    savePerson: (person) => db.put("people", person),
    removePerson: (id) => db.delete("people", id),
    replacePeople: (people) =>
      db.write(["people"], (batch) => {
        batch.clear("people");
        for (const person of people) batch.put("people", person);
      }),
    addPeople: (people) =>
      db.write(["people"], (batch) => {
        for (const person of people) batch.put("people", person);
      }),
    async loadSettings() {
      // Stored settings may predate a field; defaults fill the gaps.
      const stored = SettingsSchema.partial().safeParse(await db.get("meta", SETTINGS_KEY));
      return { ...DEFAULT_SETTINGS, ...(stored.success ? stored.data : {}) };
    },
    saveSettings: (settings) => db.put("meta", settings, SETTINGS_KEY),
    loadSentReminders: loadSent,
    async markRemindersSent(keys) {
      const sent = await loadSent();
      for (const key of keys) sent.add(key);
      // Keys start with the person id and carry the date, so last year's entries can go.
      const recent = [...sent].slice(-500);
      await db.put("meta", recent, SENT_KEY);
    },
    deleteEverything: () =>
      db.write(["people", "meta"], (batch) => {
        batch.clear("people");
        batch.clear("meta");
      }),
    close: () => {
      db.close();
    },
  };
}

export const DATABASE_NAME = "birthday-reminders";

/** Opens the app's database. The page and the service worker both use this, so they see the same data. */
export async function openStore(name = DATABASE_NAME): Promise<Store> {
  const db = await openDatabase<Stores>(name, 1, (database) => {
    database.createObjectStore("people", { keyPath: "id" });
    database.createObjectStore("meta");
  });
  return toStore(db);
}
