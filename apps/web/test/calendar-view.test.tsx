import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makePerson } from "./people.ts";
import { renderApp } from "./render.tsx";

const people = [
  makePerson({ id: "mira", name: "Mira", birthday: { month: 12, day: 4, year: 1996 } }),
  makePerson({ id: "hana", name: "Hana", birthday: { month: 12, day: 4 } }),
  makePerson({ id: "jonas", name: "Jonas", birthday: { month: 1, day: 3, year: 1977 } }),
  makePerson({ id: "felix", name: "Felix", birthday: { month: 2, day: 29, year: 1996 } }),
];

const focusedDate = () => document.activeElement?.getAttribute("data-date");
const title = () => screen.getByRole("heading", { level: 2, name: /^[A-Z][a-z]+ \d{4}$/ }).textContent;

describe("Calendar", () => {
  it("opens on this month with today selected and its birthdays listed", async () => {
    await renderApp("/calendar", { people });
    expect(await screen.findByRole("grid", { name: "December 2026" })).toBeTruthy();
    const todayCell = screen.getByRole("gridcell", { selected: true });
    expect(within(todayCell).getByRole("button").getAttribute("aria-label")).toBe(
      "Friday, 4 December, today, 2 birthdays: Hana, Mira",
    );
    const panel = within(screen.getByRole("region", { name: "Friday, 4 December" }));
    expect(panel.getAllByRole("link").map((link) => link.textContent)).toEqual(["Hana", "Mira"]);
    expect(panel.getByText("turns 30")).toBeTruthy();
  });

  it("starts the week on Monday by default and on Sunday when set", async () => {
    const monday = await renderApp("/calendar", { people });
    expect((await screen.findAllByRole("columnheader")).map((th) => th.textContent)).toEqual([
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun",
    ]);
    monday.unmount();
    await renderApp("/calendar", { people, settings: { firstDayOfWeek: 0 } });
    expect((await screen.findAllByRole("columnheader"))[0]!.textContent).toBe("Sun");
  });

  it("keeps exactly one day in the tab order", async () => {
    await renderApp("/calendar", { people });
    const grid = await screen.findByRole("grid");
    const tabbable = within(grid)
      .getAllByRole("button")
      .filter((button) => button.tabIndex === 0);
    expect(tabbable.map((button) => button.getAttribute("data-date"))).toEqual(["2026-12-04"]);
  });

  it.each([
    { keys: "{ArrowRight}", date: "2026-12-05" },
    { keys: "{ArrowLeft}", date: "2026-12-03" },
    { keys: "{ArrowDown}", date: "2026-12-11" },
    { keys: "{ArrowUp}", date: "2026-11-27" },
    { keys: "{Home}", date: "2026-11-30" },
    { keys: "{End}", date: "2026-12-06" },
    { keys: "{PageDown}", date: "2027-01-04" },
    { keys: "{PageUp}", date: "2026-11-04" },
    { keys: "{Shift>}{PageDown}{/Shift}", date: "2027-12-04" },
    { keys: "{ArrowRight}{ArrowRight}{ArrowDown}", date: "2026-12-13" },
  ])("moves to $date on $keys", async ({ keys, date }) => {
    const { user } = await renderApp("/calendar", { people });
    (await screen.findByRole("gridcell", { selected: true })).querySelector("button")!.focus();
    await user.keyboard(keys);
    expect(focusedDate()).toBe(date);
    expect(
      within(screen.getByRole("gridcell", { selected: true }))
        .getByRole("button")
        .getAttribute("data-date"),
    ).toBe(date);
  });

  it("changes month when the keyboard leaves it, and across the year end", async () => {
    const { user } = await renderApp("/calendar", { people });
    (await screen.findByRole("gridcell", { selected: true })).querySelector("button")!.focus();
    await user.keyboard("{PageDown}");
    expect(title()).toBe("January 2027");
    await user.keyboard("{ArrowUp}");
    expect(title()).toBe("December 2026");
    expect(focusedDate()).toBe("2026-12-28");
  });

  it("moves by month with the buttons and comes back with Today", async () => {
    const { user } = await renderApp("/calendar", { people });
    await user.click(await screen.findByRole("button", { name: "Next month" }));
    expect(title()).toBe("January 2027");
    expect(screen.getByRole("button", { name: /Sunday, 3 January, 1 birthday: Jonas/ })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Previous month" }));
    await user.click(screen.getByRole("button", { name: "Previous month" }));
    expect(title()).toBe("November 2026");
    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(title()).toBe("December 2026");
  });

  it("shows a 29 February birthday on 28 February in 2027 and on the 29th in 2028", async () => {
    const { user } = await renderApp("/calendar", { people });
    await screen.findByRole("grid");
    for (let month = 0; month < 2; month++)
      await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(title()).toBe("February 2027");
    expect(screen.getByRole("button", { name: "Sunday, 28 February, 1 birthday: Felix" })).toBeTruthy();

    for (let month = 0; month < 12; month++)
      await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(title()).toBe("February 2028");
    expect(screen.getByRole("button", { name: "Tuesday, 29 February, 1 birthday: Felix" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Monday, 28 February" })).toBeTruthy();
  });

  it("lists the birthdays of the day that is picked", async () => {
    const { user } = await renderApp("/calendar", { people });
    await user.click(await screen.findByRole("button", { name: /Sunday, 3 January/ }));
    const panel = within(screen.getByRole("region", { name: "Sunday, 3 January" }));
    expect(panel.getByRole("link", { name: "Jonas" })).toBeTruthy();
    expect(panel.getByText("turns 50")).toBeTruthy();

    // Picking a day from the next month turned the page to January.
    await user.click(screen.getByRole("button", { name: "Saturday, 9 January" }));
    expect(screen.getByText(/No birthdays on this day/)).toBeTruthy();
  });
});
