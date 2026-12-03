import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { openStore } from "../src/db/store.ts";
import { makePerson } from "./people.ts";
import { renderApp } from "./render.tsx";

const mira = makePerson({
  name: "Mira Solanki",
  birthday: { month: 12, day: 4, year: 1996 },
  interests: ["jazz"],
  notes: "Loves peonies",
});
const tomas = makePerson({
  name: "Tomás Rivera",
  birthday: { month: 12, day: 6, year: 1985 },
  relationship: "colleague",
});

describe("All people", () => {
  it("offers to add someone or load the demo when the list is empty", async () => {
    const { user } = await renderApp("/people");
    expect(await screen.findByRole("heading", { name: "Your list is empty" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Load demo people" }));

    expect(await screen.findByRole("article", { name: "Mira Solanki" })).toBeTruthy();
    expect(screen.getByText("13 people")).toBeTruthy();
    // Demo people never have photos.
    expect(document.querySelector("img")).toBeNull();
  });

  it("shows the next birthday, the age and the milestone on each card", async () => {
    await renderApp("/people", { people: [mira, tomas] });
    const card = within(await screen.findByRole("article", { name: "Mira Solanki" }));
    expect(card.getByText("4 December 1996")).toBeTruthy();
    expect(card.getByText("Today")).toBeTruthy();
    expect(card.getByText(/turns 30/)).toBeTruthy();
    expect(card.getByText("Milestone")).toBeTruthy();

    const other = within(screen.getByRole("article", { name: "Tomás Rivera" }));
    expect(other.getByText("In 2 days")).toBeTruthy();
    expect(other.queryByText("Milestone")).toBeNull();
  });

  it("adds a person through the form and keeps them after a reload", async () => {
    const { user, databaseName } = await renderApp("/people", { people: [tomas] });
    await user.click(await screen.findByRole("button", { name: "Add person" }));

    const dialog = within(screen.getByRole("dialog", { name: "Add a person" }));
    await user.type(dialog.getByLabelText("Name"), "Hana Sato");
    await user.type(dialog.getByLabelText("Day"), "27");
    await user.selectOptions(dialog.getByLabelText("Month"), "December");
    await user.selectOptions(dialog.getByLabelText("Relationship"), "Family");
    await user.type(dialog.getByLabelText("Interests"), "pottery{Enter}film,");
    await user.type(dialog.getByLabelText("Notes"), "Never says which year");
    await user.click(dialog.getByRole("button", { name: "Add person" }));

    const card = within(await screen.findByRole("article", { name: "Hana Sato" }));
    expect(card.getByText("27 December")).toBeTruthy();
    expect(card.getByText("In 23 days")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("2 people")).toBeTruthy();

    const stored = (await (await openStore(databaseName)).listPeople()).find((p) => p.name === "Hana Sato");
    expect(stored).toMatchObject({
      birthday: { month: 12, day: 27 },
      relationship: "family",
      interests: ["pottery", "film"],
      notes: "Never says which year",
      remindDaysBefore: 3,
    });
    expect(stored?.birthday).not.toHaveProperty("year");
  });

  it.each<{
    name: string;
    fill: { name?: string; day?: string; month?: string; year?: string };
    message: string | RegExp;
  }>([
    { name: "no name", fill: { day: "4", month: "May" }, message: "Enter a name." },
    { name: "no date", fill: { name: "Ana" }, message: /Enter the day and the month/ },
    { name: "30 February", fill: { name: "Ana", day: "30", month: "February" }, message: /does not exist/ },
    {
      name: "29 February in a common year",
      fill: { name: "Ana", day: "29", month: "February", year: "2023" },
      message: /does not exist/,
    },
    {
      name: "a date after today",
      fill: { name: "Ana", day: "5", month: "December", year: "2026" },
      message: "That date is in the future.",
    },
  ])("refuses $name and says why", async ({ fill, message }) => {
    const { user } = await renderApp("/people", { people: [tomas] });
    await user.click(await screen.findByRole("button", { name: "Add person" }));
    const dialog = within(screen.getByRole("dialog"));
    if (fill.name) await user.type(dialog.getByLabelText("Name"), fill.name);
    if (fill.day) await user.type(dialog.getByLabelText("Day"), fill.day);
    if (fill.month) await user.selectOptions(dialog.getByLabelText("Month"), fill.month);
    if (fill.year) await user.type(dialog.getByLabelText("Year (optional)"), fill.year);
    await user.click(dialog.getByRole("button", { name: "Add person" }));

    expect(dialog.getByText(message)).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(document.activeElement?.getAttribute("aria-invalid")).toBe("true");
  });

  it("accepts 29 February with no year", async () => {
    const { user } = await renderApp("/people", { people: [tomas] });
    await user.click(await screen.findByRole("button", { name: "Add person" }));
    const dialog = within(screen.getByRole("dialog"));
    await user.type(dialog.getByLabelText("Name"), "Felix");
    await user.type(dialog.getByLabelText("Day"), "29");
    await user.selectOptions(dialog.getByLabelText("Month"), "February");
    await user.click(dialog.getByRole("button", { name: "Add person" }));
    // 2027 is not a leap year, so the default rule celebrates on 28 February: 86 days from 4 December.
    expect(
      within(await screen.findByRole("article", { name: "Felix" })).getByText("In 86 days"),
    ).toBeTruthy();
  });

  it("edits a person", async () => {
    const { user } = await renderApp("/people", { people: [mira] });
    await user.click(await screen.findByRole("button", { name: "Edit Mira Solanki" }));
    const dialog = within(screen.getByRole("dialog", { name: "Edit Mira Solanki" }));
    const name = dialog.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "Mira S.");
    await user.click(dialog.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("article", { name: "Mira S." })).toBeTruthy();
    expect(screen.getByText("1 person")).toBeTruthy();
  });

  it("removes a person only after confirmation", async () => {
    const { user } = await renderApp("/people", { people: [mira, tomas] });
    await user.click(await screen.findByRole("button", { name: "Remove Mira Solanki" }));
    const confirm = within(screen.getByRole("dialog", { name: "Remove Mira Solanki?" }));
    await user.click(confirm.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("article", { name: "Mira Solanki" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Remove Mira Solanki" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Remove" }));
    await waitFor(() => {
      expect(screen.queryByRole("article", { name: "Mira Solanki" })).toBeNull();
    });
    expect(screen.getByRole("article", { name: "Tomás Rivera" })).toBeTruthy();
  });

  it("filters by search and relationship and can clear the filters", async () => {
    const { user } = await renderApp("/people", { people: [mira, tomas] });
    await user.type(await screen.findByRole("searchbox", { name: "Search people" }), "peonies");
    expect(screen.queryByRole("article", { name: "Tomás Rivera" })).toBeNull();
    expect(screen.getByText("1 of 2 shown")).toBeTruthy();

    await user.selectOptions(screen.getByLabelText("Relationship"), "Colleague");
    expect(screen.getByRole("heading", { name: "Nobody matches" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Clear the filters" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });

  it("turns a card over to show the notes and hides the front from the keyboard", async () => {
    const { user } = await renderApp("/people", { people: [mira] });
    const front = await screen.findByRole("article", { name: "Mira Solanki" });
    expect(front.hasAttribute("inert")).toBe(false);
    await user.click(within(front).getByRole("button", { name: "Notes" }));
    expect(front.hasAttribute("inert")).toBe(true);
    expect(screen.getByText("Loves peonies").closest(".flip__face")?.hasAttribute("inert")).toBe(false);
  });
});
