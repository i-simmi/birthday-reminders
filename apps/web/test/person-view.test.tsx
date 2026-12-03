import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makePerson } from "./people.ts";
import { renderApp } from "./render.tsx";

const felix = makePerson({
  id: "felix",
  name: "Felix Brandt",
  birthday: { month: 2, day: 29, year: 1996 },
  interests: ["climbing"],
  notes: "Insists he is still a child.",
  remindDaysBefore: 7,
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Person page", () => {
  it("shows the next birthday with the leap-day rule explained", async () => {
    await renderApp("/people/felix", { people: [felix] });
    expect(await screen.findByRole("heading", { level: 1, name: "Felix Brandt" })).toBeTruthy();
    expect(screen.getByText(/born 29 February 1996/)).toBeTruthy();
    expect(screen.getByText("In 86 days")).toBeTruthy();
    expect(screen.getByText(/Sunday, 28 February · turns 31/)).toBeTruthy();
    expect(screen.getByText(/this app celebrates on 28 February/)).toBeTruthy();
    expect(screen.getByText("7 days before, and on the day.")).toBeTruthy();
  });

  it("follows the 1 March rule when it is chosen in settings", async () => {
    await renderApp("/people/felix", { people: [felix], settings: { leapDayRule: "mar1" } });
    expect(await screen.findByText("In 87 days")).toBeTruthy();
    expect(screen.getByText(/Monday, 1 March/)).toBeTruthy();
  });

  it("downloads a calendar file named after the person", async () => {
    let saved: { blob: Blob; name: string } | undefined;
    const blobs: Blob[] = [];
    URL.createObjectURL = (blob: Blob) => `blob:fake-${blobs.push(blob)}`;
    URL.revokeObjectURL = () => undefined;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click(
      this: HTMLAnchorElement,
    ) {
      saved = { blob: blobs.at(-1)!, name: this.download };
    });

    const { user } = await renderApp("/people/felix", { people: [felix] });
    await user.click(await screen.findByRole("button", { name: "Add to my calendar" }));

    expect(saved?.name).toBe("felix-brandt-birthday.ics");
    expect(saved?.blob.type).toBe("text/calendar;charset=utf-8");
    const ics = await saved!.blob.text();
    expect(ics).toContain("SUMMARY:Felix Brandt's birthday");
    expect(ics).toContain("RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1");
    expect(ics).toContain("TRIGGER:-P6DT15H");
  });

  it("goes back to the list after the person is removed", async () => {
    const { user } = await renderApp("/people/felix", { people: [felix, makePerson({ name: "Mira" })] });
    await user.click(await screen.findByRole("button", { name: "Remove" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Remove" }));
    await waitFor(() => {
      expect(window.location.pathname).toBe("/people");
    });
    expect(await screen.findByRole("heading", { name: "All people" })).toBeTruthy();
    expect(screen.queryByText("Felix Brandt")).toBeNull();
  });

  it("says so when the address points at nobody", async () => {
    await renderApp("/people/nobody", { people: [felix] });
    expect(await screen.findByRole("heading", { name: "There is no page here" })).toBeTruthy();
  });

  it("opens from the name on a card", async () => {
    const { user } = await renderApp("/people", { people: [felix] });
    await user.click(await screen.findByRole("link", { name: "Felix Brandt" }));
    expect(window.location.pathname).toBe("/people/felix");
    expect(screen.getByRole("heading", { level: 1, name: "Felix Brandt" })).toBeTruthy();
  });
});
