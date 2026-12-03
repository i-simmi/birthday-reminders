import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { splitDuration } from "../src/app/countdown.ts";
import { openStore } from "../src/db/store.ts";
import { makePerson } from "./people.ts";
import { renderApp } from "./render.tsx";

const people = [
  makePerson({ id: "mira", name: "Mira", birthday: { month: 12, day: 4, year: 1996 } }),
  makePerson({ id: "tomas", name: "Tomás", birthday: { month: 12, day: 6, year: 1985 } }),
  makePerson({ id: "jonas", name: "Jonas", birthday: { month: 1, day: 3, year: 1977 } }),
  makePerson({ id: "noor", name: "Noor", birthday: { month: 1, day: 17, year: 1994 } }),
  makePerson({ id: "ingrid", name: "Ingrid", birthday: { month: 2, day: 17 } }),
  makePerson({ id: "june", name: "June", birthday: { month: 6, day: 1 } }),
];

describe("Upcoming", () => {
  it("groups the next 30 days by month across the year end", async () => {
    await renderApp("/upcoming", { people });
    expect(await screen.findByText("3 birthdays in the next 30 days")).toBeTruthy();

    const december = within(screen.getByRole("region", { name: "December 2026" }));
    expect(december.getAllByRole("listitem").map((row) => within(row).getByRole("link").textContent)).toEqual(
      ["Mira", "Tomás"],
    );
    expect(december.getByText("Today")).toBeTruthy();
    expect(december.getByText("Sunday · turns 41")).toBeTruthy();

    const january = within(screen.getByRole("region", { name: "January 2027" }));
    expect(january.getByText("In 30 days")).toBeTruthy();
    expect(january.getByText("Sunday · turns 50")).toBeTruthy();
    expect(january.getByText("Milestone")).toBeTruthy();
    expect(screen.queryByText("Noor")).toBeNull();
  });

  it("widens to 60 and 90 days and remembers the choice", async () => {
    const { user, databaseName } = await renderApp("/upcoming", { people });
    await user.click(await screen.findByRole("radio", { name: "60 days" }));
    expect(await screen.findByText("4 birthdays in the next 60 days")).toBeTruthy();
    await user.click(screen.getByRole("radio", { name: "90 days" }));
    expect(await screen.findByText("5 birthdays in the next 90 days")).toBeTruthy();
    expect(screen.getByRole("region", { name: "February 2027" })).toBeTruthy();
    expect((await (await openStore(databaseName)).loadSettings()).upcomingWindow).toBe(90);
  });

  it("counts down to the start of the nearest birthday that is not today", async () => {
    // The clock is fixed at noon on the 4th; Tomás's birthday starts at midnight on the 6th.
    await renderApp("/upcoming", { people });
    const nextUp = within(await screen.findByRole("region", { name: "Next birthday" }));
    expect(nextUp.getByRole("link", { name: "Tomás" })).toBeTruthy();
    const timer = nextUp.getByRole("timer", { name: "Time until Tomás's birthday" });
    expect(timer.textContent).toBe("01days12hours00min00sec");
    expect(timer.getAttribute("aria-live")).toBe("off");
    expect(nextUp.getByRole("status").textContent).toBe("1 day until Tomás's birthday.");
  });

  it("offers a wider window when the next 30 days are empty", async () => {
    const { user } = await renderApp("/upcoming", { people: [people[4]!] });
    expect(await screen.findByRole("heading", { name: "Nothing in the next 30 days" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Look 90 days ahead" }));
    expect(await screen.findByText("1 birthday in the next 90 days")).toBeTruthy();
    expect(screen.getByRole("region", { name: "February 2027" })).toBeTruthy();
  });
});

describe("countdown maths", () => {
  it.each([
    { ms: 0, expected: { days: 0, hours: 0, minutes: 0, seconds: 0 } },
    { ms: 999, expected: { days: 0, hours: 0, minutes: 0, seconds: 0 } },
    { ms: 61_000, expected: { days: 0, hours: 0, minutes: 1, seconds: 1 } },
    { ms: 86_400_000 - 1000, expected: { days: 0, hours: 23, minutes: 59, seconds: 59 } },
    {
      ms: 2 * 86_400_000 + 3 * 3_600_000 + 4 * 60_000 + 5000,
      expected: { days: 2, hours: 3, minutes: 4, seconds: 5 },
    },
    { ms: -5000, expected: { days: 0, hours: 0, minutes: 0, seconds: 0 } },
  ])("$ms ms", ({ ms, expected }) => {
    expect(splitDuration(ms)).toEqual(expected);
  });
});
