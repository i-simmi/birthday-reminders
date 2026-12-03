import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { openStore } from "../src/db/store.ts";
import { createBackup } from "../src/import/backup.ts";
import { BackupSchema, DEFAULT_SETTINGS } from "../src/people/schema.ts";
import { media } from "./media.ts";
import { makePerson } from "./people.ts";
import { NOW, renderApp } from "./render.tsx";

const mira = makePerson({ id: "mira", name: "Mira", birthday: { month: 12, day: 4, year: 1996 } });
const tomas = makePerson({ id: "tomas", name: "Tomás", birthday: { month: 12, day: 6, year: 1985 } });

/** Captures what the page tries to download. */
function captureDownloads() {
  const downloads: { name: string; blob: Blob }[] = [];
  const blobs: Blob[] = [];
  URL.createObjectURL = (blob: Blob) => `blob:fake-${blobs.push(blob)}`;
  URL.revokeObjectURL = () => undefined;
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click(this: HTMLAnchorElement) {
    downloads.push({ name: this.download, blob: blobs.at(-1)! });
  });
  return downloads;
}

const jsonFile = (content: unknown, name = "backup.json") =>
  new File([typeof content === "string" ? content : JSON.stringify(content)], name, {
    type: "application/json",
  });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Settings: appearance and dates", () => {
  it("follows the device theme until a theme is chosen, and remembers the choice", async () => {
    media.dark = true;
    const { user, databaseName } = await renderApp("/settings");
    await screen.findByRole("heading", { name: "Settings" });
    expect(document.documentElement.dataset["theme"]).toBe("dark");

    await user.click(screen.getByRole("radio", { name: "Light" }));
    await waitFor(() => {
      expect(document.documentElement.dataset["theme"]).toBe("light");
    });
    expect((await (await openStore(databaseName)).loadSettings()).theme).toBe("light");
    expect(JSON.parse(localStorage.getItem("birthday-reminders:appearance") ?? "{}")).toMatchObject({
      theme: "light",
    });
  });

  it("changes the accent colour of the whole page", async () => {
    const { user } = await renderApp("/settings");
    await user.click(await screen.findByRole("radio", { name: "Ocean" }));
    await waitFor(() => {
      expect(document.documentElement.dataset["accent"]).toBe("ocean");
    });
  });

  it("saves the leap-day rule, the first day of the week, the date format and the language", async () => {
    const { user, databaseName } = await renderApp("/settings");
    await user.click(await screen.findByRole("radio", { name: "1 March" }));
    await user.click(screen.getByRole("radio", { name: "Sunday" }));
    await user.selectOptions(screen.getByLabelText("Date format"), "December 4, 1996");
    await user.selectOptions(screen.getByLabelText("Write greetings in"), "Hindi");
    const remind = screen.getByLabelText(/remind me this many days before/);
    await user.clear(remind);
    await user.type(remind, "10");

    await waitFor(async () => {
      expect(await (await openStore(databaseName)).loadSettings()).toMatchObject({
        leapDayRule: "mar1",
        firstDayOfWeek: 0,
        dateFormat: "mdy",
        greetingLanguage: "hi",
        remindDaysBefore: 10,
      });
    });
  });
});

describe("Settings: backup and restore", () => {
  it("exports a backup that passes its own schema and holds every person", async () => {
    const downloads = captureDownloads();
    const { user } = await renderApp("/settings", { people: [mira, tomas], settings: { accent: "emerald" } });
    await user.click(await screen.findByRole("button", { name: "Export a backup" }));

    expect(downloads[0]?.name).toBe("birthday-reminders-backup.json");
    const backup = BackupSchema.parse(JSON.parse(await downloads[0]!.blob.text()));
    expect(backup.people.map((p) => p.name)).toEqual(["Mira", "Tomás"]);
    expect(backup.settings?.accent).toBe("emerald");
    expect(backup.exportedAt).toBe(NOW.toISOString());
  });

  it("adds the people from a backup to the list", async () => {
    const { user, databaseName } = await renderApp("/settings", { people: [mira] });
    const backup = createBackup([tomas, { ...mira, notes: "from the file" }], DEFAULT_SETTINGS, NOW);
    await user.upload(await screen.findByLabelText("Restore a backup"), jsonFile(backup));

    const dialog = within(await screen.findByRole("dialog", { name: "Restore this backup?" }));
    expect(dialog.getByText(/The file holds 2 people, exported on 2026-12-04. You have 1 now./)).toBeTruthy();
    await user.click(dialog.getByRole("button", { name: "Add to my list" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    const stored = await (await openStore(databaseName)).listPeople();
    expect(stored.map((p) => p.name).sort()).toEqual(["Mira", "Tomás"]);
    expect(stored.find((p) => p.id === "mira")?.notes).toBe("from the file");
  });

  it("replaces the list and the settings when asked to", async () => {
    const { user, databaseName } = await renderApp("/settings", { people: [mira] });
    const backup = createBackup([tomas], { ...DEFAULT_SETTINGS, leapDayRule: "mar1" }, NOW);
    await user.upload(await screen.findByLabelText("Restore a backup"), jsonFile(backup));
    await user.click(await screen.findByRole("button", { name: "Replace my list" }));

    await waitFor(async () => {
      const store = await openStore(databaseName);
      expect((await store.listPeople()).map((p) => p.name)).toEqual(["Tomás"]);
      expect((await store.loadSettings()).leapDayRule).toBe("mar1");
    });
  });

  it.each([
    { name: "a file that is not JSON", file: jsonFile("{ not json"), message: /is not JSON/ },
    {
      name: "JSON from somewhere else",
      file: jsonFile({ hello: "world" }),
      message: /not a Birthday Reminders backup/,
    },
    {
      name: "a backup with a broken person",
      file: jsonFile({
        ...createBackup([mira], DEFAULT_SETTINGS, NOW),
        people: [{ ...mira, birthday: { month: 13, day: 1 } }],
      }),
      message: /problem at "people.0.birthday.month"/,
    },
  ])("refuses $name and changes nothing", async ({ file, message }) => {
    const { user, databaseName } = await renderApp("/settings", { people: [mira] });
    await user.upload(await screen.findByLabelText("Restore a backup"), file);
    expect((await screen.findByRole("alert")).textContent).toMatch(message);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await (await openStore(databaseName)).listPeople()).toHaveLength(1);
  });

  it("downloads one calendar file for everyone", async () => {
    const downloads = captureDownloads();
    const { user } = await renderApp("/settings", { people: [mira, tomas] });
    await user.click(await screen.findByRole("button", { name: "Add everyone to my calendar" }));
    expect(downloads[0]?.name).toBe("birthdays.ics");
    expect((await downloads[0]!.blob.text()).match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });

  it("deletes everything only after confirmation", async () => {
    const { user, databaseName } = await renderApp("/settings", {
      people: [mira, tomas],
      settings: { accent: "ocean" },
    });
    await user.click(await screen.findByRole("button", { name: "Delete everything" }));
    const dialog = within(screen.getByRole("dialog", { name: "Delete everything?" }));
    expect(dialog.getByText(/This removes 2 people/)).toBeTruthy();
    await user.click(dialog.getByRole("button", { name: "Delete everything" }));

    await waitFor(async () => {
      const store = await openStore(databaseName);
      expect(await store.listPeople()).toEqual([]);
      expect(await store.loadSettings()).toEqual(DEFAULT_SETTINGS);
    });
    expect(document.documentElement.dataset["accent"]).toBe("raspberry");
  });
});

describe("Settings: CSV import", () => {
  const csv = [
    "Full name,Date of birth,Group,Hobbies",
    "Ana Lopes,25/12/1990,family,chess; tea",
    "Ben Okoro,03/04/1988,work,",
    ",01/01/2000,,",
    "Cara Novak,31/02/1999,friend,",
  ].join("\n");
  const csvFile = (text: string) => new File([text], "people.csv", { type: "text/csv" });

  it("previews the mapping, the people and the skipped rows, then imports", async () => {
    const { user, databaseName } = await renderApp("/settings", { settings: { remindDaysBefore: 5 } });
    await user.upload(await screen.findByLabelText("Import a CSV file"), csvFile(csv));

    const dialog = within(await screen.findByRole("dialog", { name: "Import from CSV" }));
    expect(dialog.getByLabelText<HTMLSelectElement>(/^Name/).selectedOptions[0]?.textContent).toBe(
      "Full name",
    );
    expect(dialog.getByLabelText<HTMLSelectElement>(/^Birthday/).selectedOptions[0]?.textContent).toBe(
      "Date of birth",
    );
    expect(dialog.getByLabelText<HTMLSelectElement>(/^Notes/).selectedOptions[0]?.textContent).toBe(
      "Not in the file",
    );
    // 25/12 can only be day-first, so the order was detected.
    expect(dialog.getByRole<HTMLInputElement>("radio", { name: "Day first (3 April)" }).checked).toBe(true);
    expect(dialog.getByRole("status").textContent).toBe("2 people ready, 2 rows skipped");
    expect(dialog.getByRole("cell", { name: "25 December 1990" })).toBeTruthy();
    expect(dialog.getByRole("cell", { name: "3 April 1988" })).toBeTruthy();
    expect(dialog.getByText("Line 4: no name")).toBeTruthy();
    expect(dialog.getByText('Line 5: "31/02/1999" is not a date')).toBeTruthy();

    await user.click(dialog.getByRole("button", { name: "Import 2 people" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    const stored = await (await openStore(databaseName)).listPeople();
    expect(stored.map((p) => [p.name, p.relationship, p.interests, p.remindDaysBefore]).sort()).toEqual([
      ["Ana Lopes", "family", ["chess", "tea"], 5],
      ["Ben Okoro", "colleague", [], 5],
    ]);
  });

  it("re-reads the dates when the order is switched", async () => {
    const { user } = await renderApp("/settings");
    await user.upload(
      await screen.findByLabelText("Import a CSV file"),
      csvFile("name,birthday\nBen,03/04/1988"),
    );
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByRole("cell", { name: "3 April 1988" })).toBeTruthy();
    await user.click(dialog.getByRole("radio", { name: "Month first (4 March)" }));
    expect(dialog.getByRole("cell", { name: "4 March 1988" })).toBeTruthy();
  });

  it("cannot import until a name and a birthday column are chosen", async () => {
    const { user } = await renderApp("/settings");
    await user.upload(await screen.findByLabelText("Import a CSV file"), csvFile("who,when\nBen,03/04/1988"));
    const dialog = within(await screen.findByRole("dialog"));
    // Unknown headers: the first two columns are assumed, and the header row is read as data.
    expect(dialog.getByRole("status").textContent).toBe("1 person ready, 1 row skipped");

    await user.selectOptions(dialog.getByLabelText(/^Birthday/), "Not in the file");
    expect(dialog.getByRole<HTMLButtonElement>("button", { name: /^Import/ }).disabled).toBe(true);
  });
});
