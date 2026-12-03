import type { GiftResponse, GreetingResponse } from "@birthday/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { greetingName } from "../src/writer/GreetingWriter.tsx";
import { makePerson } from "./people.ts";
import { renderApp } from "./render.tsx";

const mira = makePerson({
  id: "mira",
  name: "Mira Solanki",
  birthday: { month: 12, day: 4, year: 1996 },
  relationship: "friend",
  interests: ["gardening", "jazz"],
  notes: "PRIVATE: allergic to lilies",
});

const claudeGreetings: GreetingResponse = {
  variants: ["Happy 30th, Mira!", "Mira, thirty suits you.", "To Mira at thirty: more jazz."],
  source: "claude",
  fallbackReason: null,
  usage: { inputTokens: 800, outputTokens: 200, costUsd: 0.00018 },
};

interface Call {
  path: string;
  body: Record<string, unknown>;
}

/** Replaces fetch with a function that answers from `reply` and records each request. */
function fakeApi(reply: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", (input: string, init: RequestInit) => {
    const call = { path: input, body: JSON.parse(init.body as string) as Record<string, unknown> };
    calls.push(call);
    return Promise.resolve(reply(call));
  });
  return calls;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("what to call someone", () => {
  it.each([
    ["Mira Solanki", "Mira"],
    ["Grandma Ines", "Grandma Ines"],
    ["Dr. Anand Rao", "Dr. Anand Rao"],
    ["Felix", "Felix"],
    ["  Jean-Luc   Picard ", "Jean-Luc"],
  ])("%j -> %j", (full, expected) => {
    expect(greetingName(full)).toBe(expected);
  });
});

describe("Greeting writer", () => {
  it("sends only what the greeting needs and shows three variants from Claude", async () => {
    const calls = fakeApi(() => json(claudeGreetings));
    const { user } = await renderApp("/people/mira", { people: [mira] });
    await user.click(await screen.findByRole("radio", { name: "Funny" }));
    await user.click(screen.getByRole("radio", { name: "Short" }));
    await user.click(screen.getByRole("button", { name: "Write greetings" }));

    expect(await screen.findByText("Written by Claude")).toBeTruthy();
    expect(screen.getAllByRole("radio", { name: /^Greeting \d$/ })).toHaveLength(3);
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Greeting 1, editable" }).value).toBe(
      "Happy 30th, Mira!",
    );

    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual({
      path: "/api/greetings",
      body: {
        name: "Mira",
        relationship: "friend",
        interests: ["gardening", "jazz"],
        turning: 30,
        tone: "funny",
        length: "short",
        language: "en",
        count: 3,
        avoid: [],
        variation: 1,
      },
    });
    expect(JSON.stringify(calls[0])).not.toContain("lilies");
  });

  it("labels server templates as templates and says why", async () => {
    fakeApi(() => json({ ...claudeGreetings, source: "templates", usage: null }));
    const { user } = await renderApp("/people/mira", { people: [mira] });
    await user.click(await screen.findByRole("button", { name: "Write greetings" }));
    expect(await screen.findByText("Templates, not AI")).toBeTruthy();
    expect(screen.getByText(/runs without an AI key/)).toBeTruthy();
  });

  it.each([
    {
      name: "the model declined",
      reply: () => json({ ...claudeGreetings, source: "templates", fallbackReason: "refusal" }),
      notice: /The AI declined/,
    },
    {
      name: "the daily budget is spent",
      reply: () => json({ error: { code: "spend_cap_reached", message: "x" } }, 429),
      notice: /Today's AI budget is used up/,
    },
    {
      name: "the rate limit is hit",
      reply: () => json({ error: { code: "rate_limited", message: "x" } }, 429),
      notice: /Too many requests/,
    },
    {
      name: "the server fails",
      reply: () => json({ error: { code: "internal_error", message: "x" } }, 500),
      notice: /could not be reached/,
    },
    {
      name: "the answer is not what the API promises",
      reply: () => json({ variants: [] }),
      notice: /could not be reached/,
    },
  ])("falls back to templates when $name", async ({ reply, notice }) => {
    fakeApi(reply);
    const { user } = await renderApp("/people/mira", { people: [mira] });
    await user.click(await screen.findByRole("button", { name: "Write greetings" }));
    expect(await screen.findByText("Templates, not AI")).toBeTruthy();
    expect(screen.getByText(notice)).toBeTruthy();
    expect(screen.getAllByRole("radio", { name: /^Greeting \d$/ })).toHaveLength(3);
  });

  it("writes template greetings on the device when there is no network", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
    const { user } = await renderApp("/people/mira", { people: [mira] });
    await user.click(await screen.findByRole("button", { name: "Write greetings" }));
    expect(await screen.findByText(/made on this device/)).toBeTruthy();
    const first = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Greeting 1, editable" }).value;
    expect(first).toContain("Mira");
    // Medium greetings take turns between the age and an interest; 30 is a milestone, so one says "big".
    const all = screen.getAllByText(/Mira/, { selector: ".variant__text" }).map((node) => node.textContent);
    expect(all.join(" ")).toMatch(/Turning 30 is a big one|30! A milestone/);
    expect(all.join(" ")).toMatch(/gardening|jazz/);
  });

  it("shows the server's message for a rejected request and no greetings", async () => {
    fakeApi(() => json({ error: { code: "input_invalid", message: "name: Too big" } }, 400));
    const { user } = await renderApp("/people/mira", { people: [mira] });
    await user.click(await screen.findByRole("button", { name: "Write greetings" }));
    expect((await screen.findByRole("alert")).textContent).toBe("name: Too big");
    expect(screen.queryByRole("radio", { name: "Greeting 1" })).toBeNull();
  });

  it("lets the person pick a variant, edit it and copy the edited text", async () => {
    fakeApi(() => json(claudeGreetings));
    const { user } = await renderApp("/people/mira", { people: [mira] });
    const copied: string[] = [];
    vi.spyOn(navigator.clipboard, "writeText").mockImplementation((text) => {
      copied.push(text);
      return Promise.resolve();
    });
    await user.click(await screen.findByRole("button", { name: "Write greetings" }));
    await user.click(await screen.findByRole("radio", { name: "Greeting 2" }));

    const editor = screen.getByRole("textbox", { name: "Greeting 2, editable" });
    await user.type(editor, " See you Friday!");
    const card = within(editor.closest(".variant")!);
    await user.click(card.getByRole("button", { name: "Copy" }));

    expect(copied).toEqual(["Mira, thirty suits you. See you Friday!"]);
    expect(await screen.findByText("Greeting copied")).toBeTruthy();
    // The send links carry the edited text too.
    const send = within(screen.getByRole("group", { name: "Send the selected greeting" }));
    expect(send.getByRole("link", { name: "WhatsApp" }).getAttribute("href")).toBe(
      `https://wa.me/?text=${encodeURIComponent("Mira, thirty suits you. See you Friday!")}`,
    );
    expect(send.getByRole("link", { name: "Email" }).getAttribute("href")).toContain(
      encodeURIComponent("See you Friday!"),
    );
  });

  it("replaces a single variant and tells the writer what is already on screen", async () => {
    const calls = fakeApi(({ body }) =>
      json(
        body["count"] === 1
          ? { ...claudeGreetings, variants: ["A brand new one for Mira."] }
          : claudeGreetings,
      ),
    );
    const { user } = await renderApp("/people/mira", { people: [mira] });
    await user.click(await screen.findByRole("button", { name: "Write greetings" }));
    await screen.findByText("Written by Claude");

    const third = within(screen.getByText("To Mira at thirty: more jazz.").closest(".variant")!);
    await user.click(third.getByRole("button", { name: "Another one" }));

    expect(await screen.findByText("A brand new one for Mira.")).toBeTruthy();
    expect(screen.queryByText("To Mira at thirty: more jazz.")).toBeNull();
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Greeting 1, editable" }).value).toBe(
      "Happy 30th, Mira!",
    );
    expect(calls[1]?.body).toMatchObject({ count: 1, avoid: claudeGreetings.variants, variation: 2 });
  });

  it("marks the greeting with its language and uses the default from settings", async () => {
    const calls = fakeApi(() => json({ ...claudeGreetings, variants: ["जन्मदिन मुबारक, मीरा!", "दो", "तीन"] }));
    const { user } = await renderApp("/people/mira", {
      people: [mira],
      settings: { greetingLanguage: "hi" },
    });
    expect((await screen.findByLabelText<HTMLSelectElement>("Language")).value).toBe("hi");
    await user.click(screen.getByRole("button", { name: "Write greetings" }));
    expect((await screen.findByRole("textbox", { name: "Greeting 1, editable" })).getAttribute("lang")).toBe(
      "hi",
    );
    expect(calls[0]?.body["language"]).toBe("hi");
  });

  it("leaves the age out for someone whose birth year is not known", async () => {
    const calls = fakeApi(() => json(claudeGreetings));
    const hana = makePerson({ id: "hana", name: "Hana Sato", birthday: { month: 12, day: 27 } });
    const { user } = await renderApp("/people/hana", { people: [hana] });
    await user.click(await screen.findByRole("button", { name: "Write greetings" }));
    await screen.findByText("Written by Claude");
    expect(calls[0]?.body).not.toHaveProperty("turning");
  });
});

describe("Gift ideas", () => {
  const ideas: GiftResponse = {
    ideas: [
      { title: "A pair of quality secateurs", reason: "She gardens most weekends.", priceRange: "medium" },
      { title: "A jazz record", reason: "For her collection.", priceRange: "small" },
      { title: "A seed subscription", reason: "New things to grow.", priceRange: "medium" },
    ],
    source: "claude",
    fallbackReason: null,
    usage: null,
  };

  it("asks without the name and lists each idea with its reason and price range", async () => {
    const calls = fakeApi(() => json(ideas));
    const { user } = await renderApp("/people/mira/gifts", { people: [mira] });
    await user.click(await screen.findByRole("radio", { name: "Generous" }));
    await user.click(screen.getByRole("button", { name: "Suggest gifts" }));

    expect(await screen.findByRole("heading", { name: "A pair of quality secateurs" })).toBeTruthy();
    expect(screen.getByText("She gardens most weekends.")).toBeTruthy();
    expect(screen.getAllByText("Price range: medium")).toHaveLength(2);
    expect(screen.getByText("Price range: small")).toBeTruthy();
    expect(calls[0]).toEqual({
      path: "/api/gift-ideas",
      body: { relationship: "friend", interests: ["gardening", "jazz"], turning: 30, budget: "generous" },
    });
  });

  it("uses the gift rules on the device when the server cannot be reached", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
    const { user } = await renderApp("/people/mira/gifts", { people: [mira] });
    await user.click(await screen.findByRole("button", { name: "Suggest gifts" }));
    expect(await screen.findByText("Templates, not AI")).toBeTruthy();
    expect(screen.getByText("Because of their interest in gardening.")).toBeTruthy();
    expect(screen.queryByText(/[$€£₹]/)).toBeNull();
  });
});

describe("Person page tabs", () => {
  it("opens the tab named in the address", async () => {
    await renderApp("/people/mira/gifts", { people: [mira] });
    expect((await screen.findByRole("tab", { name: "Gift ideas" })).getAttribute("aria-selected")).toBe(
      "true",
    );
    expect(screen.getByRole("tabpanel", { name: "Gift ideas" })).toBeTruthy();
  });

  it("moves between tabs with the arrow keys and keeps the address in step", async () => {
    const { user } = await renderApp("/people/mira", { people: [mira] });
    (await screen.findByRole("tab", { name: "Greeting" })).focus();
    await user.keyboard("{ArrowRight}");
    await waitFor(() => {
      expect(window.location.pathname).toBe("/people/mira/gifts");
    });
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Gift ideas" }));
    expect(screen.getByRole("tab", { name: "Greeting" }).tabIndex).toBe(-1);
    await user.keyboard("{Home}");
    expect(window.location.pathname).toBe("/people/mira");
  });
});
