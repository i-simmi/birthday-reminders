import { describe, expect, it } from "vitest";
import { openDatabase } from "../src/db/idb.ts";
import { openStore } from "../src/db/store.ts";
import { DEFAULT_SETTINGS } from "../src/people/schema.ts";
import { freshDatabaseName, makePerson } from "./people.ts";

describe("typed IndexedDB wrapper", () => {
  interface Stores {
    notes: { id: string; text: string };
  }
  const open = (name: string) =>
    openDatabase<Stores>(name, 1, (db) => {
      db.createObjectStore("notes", { keyPath: "id" });
    });

  it("stores, reads back, lists and deletes values", async () => {
    const db = await open(freshDatabaseName());
    await db.put("notes", { id: "a", text: "first" });
    await db.put("notes", { id: "b", text: "second" });
    expect(await db.get("notes", "a")).toEqual({ id: "a", text: "first" });
    expect(await db.getAll("notes")).toHaveLength(2);
    await db.delete("notes", "a");
    expect(await db.get("notes", "a")).toBeUndefined();
  });

  it("keeps data after the database is closed and opened again", async () => {
    const name = freshDatabaseName();
    const first = await open(name);
    await first.put("notes", { id: "a", text: "kept" });
    first.close();
    const second = await open(name);
    expect(await second.get("notes", "a")).toEqual({ id: "a", text: "kept" });
  });

  it("rolls back every write in a batch when one of them fails", async () => {
    const db = await open(freshDatabaseName());
    await db.put("notes", { id: "a", text: "original" });
    const failing = db.write(["notes"], (batch) => {
      batch.clear("notes");
      batch.put("notes", { id: "b", text: "new" });
      // A value with no key path cannot be stored, which aborts the transaction.
      batch.put("notes", { text: "no id" } as unknown as Stores["notes"]);
    });
    await expect(failing).rejects.toThrow();
    expect(await db.getAll("notes")).toEqual([{ id: "a", text: "original" }]);
  });
});

describe("people store", () => {
  it("saves, updates and removes a person", async () => {
    const store = await openStore(freshDatabaseName());
    const mira = makePerson({ name: "Mira" });
    await store.savePerson(mira);
    await store.savePerson({ ...mira, notes: "Likes peonies" });
    expect(await store.listPeople()).toEqual([{ ...mira, notes: "Likes peonies" }]);
    await store.removePerson(mira.id);
    expect(await store.listPeople()).toEqual([]);
  });

  it("replaces the whole list at once", async () => {
    const store = await openStore(freshDatabaseName());
    await store.savePerson(makePerson({ name: "Old" }));
    await store.replacePeople([makePerson({ name: "New 1" }), makePerson({ name: "New 2" })]);
    expect((await store.listPeople()).map((p) => p.name).sort()).toEqual(["New 1", "New 2"]);
  });

  it("returns default settings first, then what was saved", async () => {
    const store = await openStore(freshDatabaseName());
    expect(await store.loadSettings()).toEqual(DEFAULT_SETTINGS);
    await store.saveSettings({ ...DEFAULT_SETTINGS, leapDayRule: "mar1", accent: "ocean" });
    expect(await store.loadSettings()).toMatchObject({ leapDayRule: "mar1", accent: "ocean" });
  });

  it("remembers which reminders were sent", async () => {
    const store = await openStore(freshDatabaseName());
    await store.markRemindersSent(["p1|2026-12-04|on_the_day"]);
    await store.markRemindersSent(["p2|2026-12-07|ahead"]);
    expect([...(await store.loadSentReminders())]).toEqual([
      "p1|2026-12-04|on_the_day",
      "p2|2026-12-07|ahead",
    ]);
  });

  it("deletes people, settings and the reminder log together", async () => {
    const store = await openStore(freshDatabaseName());
    await store.savePerson(makePerson());
    await store.saveSettings({ ...DEFAULT_SETTINGS, theme: "dark" });
    await store.markRemindersSent(["k"]);
    await store.deleteEverything();
    expect(await store.listPeople()).toEqual([]);
    expect(await store.loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect((await store.loadSentReminders()).size).toBe(0);
  });

  it("skips a stored row that does not fit the schema", async () => {
    const name = freshDatabaseName();
    const store = await openStore(name);
    await store.savePerson(makePerson({ name: "Good" }));
    await store.savePerson({ id: "bad", name: "" } as never);
    expect((await store.listPeople()).map((p) => p.name)).toEqual(["Good"]);
  });
});
