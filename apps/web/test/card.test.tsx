import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CARD_COLORS, CARD_FONTS, type CardSpec, DESIGNS } from "../src/card/designs.ts";
import { drawCard, legibleOn, mix } from "../src/card/draw.ts";
import { contrastRatio } from "../src/theme/contrast.ts";
import { fitText, wrapText } from "../src/card/text.ts";
import { makePerson } from "./people.ts";
import { renderApp } from "./render.tsx";

// Every character is 10 units wide at size 20, and scales with the size.
const measureAt = (size: number) => (text: string) => text.length * (size / 2);
const measure = measureAt(20);

describe("wrapping text for the canvas", () => {
  it.each([
    { name: "a short line", text: "Happy birthday", width: 200, lines: ["Happy birthday"] },
    {
      name: "at a word boundary",
      text: "Happy birthday dear Mira",
      width: 150,
      lines: ["Happy birthday", "dear Mira"],
    },
    {
      name: "keeping typed line breaks",
      text: "Roses are red\n\nSo is cake",
      width: 300,
      lines: ["Roses are red", "", "So is cake"],
    },
    { name: "collapsing extra spaces", text: "one   two", width: 300, lines: ["one two"] },
    {
      name: "splitting a word longer than the line",
      text: "Supercalifragilistic day",
      width: 100,
      lines: ["Supercalif", "ragilistic", "day"],
    },
    { name: "an empty message", text: "", width: 100, lines: [""] },
  ])("$name", ({ text, width, lines }) => {
    expect(wrapText(measure, text, width)).toEqual(lines);
  });

  it("never produces a line wider than the limit", () => {
    const text = "May the year open slowly, like a door onto a garden, and extraordinarily unhurriedly so.";
    for (const width of [80, 130, 250]) {
      for (const line of wrapText(measure, text, width)) expect(measure(line)).toBeLessThanOrEqual(width);
    }
  });
});

describe("fitting text into a box", () => {
  const sizes = { maxSize: 40, minSize: 20, lineHeight: 1.5 };

  it("uses the largest size for a short message", () => {
    expect(fitText(measureAt, "Hi Mira", { width: 400, height: 300 }, sizes)).toEqual({
      size: 40,
      lineHeight: 60,
      lines: ["Hi Mira"],
    });
  });

  it("shrinks the lettering until a longer message fits", () => {
    const fitted = fitText(measureAt, "word ".repeat(30).trim(), { width: 400, height: 300 }, sizes);
    expect(fitted.size).toBeLessThan(40);
    expect(fitted.size).toBeGreaterThanOrEqual(20);
    expect(fitted.lines.length * fitted.lineHeight).toBeLessThanOrEqual(300);
  });

  it("cuts a message that cannot fit even at the smallest size and marks the cut", () => {
    const fitted = fitText(measureAt, "word ".repeat(400).trim(), { width: 400, height: 300 }, sizes);
    expect(fitted.size).toBe(20);
    expect(fitted.lines).toHaveLength(10);
    expect(fitted.lines.at(-1)?.endsWith("…")).toBe(true);
  });
});

/** A canvas context that draws nothing and records every call, since jsdom has no canvas. */
function recordingContext() {
  const calls: { method: string; args: unknown[] }[] = [];
  const state: Record<string, unknown> = { font: "400 20px serif" };
  const context = new Proxy(state, {
    get(target, property: string) {
      if (property in target) return target[property];
      if (property === "measureText") {
        return (text: string) => {
          const size = Number(/(\d+(?:\.\d+)?)px/.exec(String(target["font"]))?.[1] ?? 20);
          return { width: text.length * size * 0.5 };
        };
      }
      if (property.startsWith("create")) return () => ({ addColorStop: () => undefined });
      return (...args: unknown[]) => {
        calls.push({ method: property, args });
      };
    },
    set(target, property: string, value) {
      target[property] = value;
      return true;
    },
  });
  const texts = () => calls.filter((call) => call.method === "fillText").map((call) => String(call.args[0]));
  return { context: context as unknown as CanvasRenderingContext2D, calls, texts };
}

const spec = (overrides: Partial<CardSpec> = {}): CardSpec => ({
  design: "confetti",
  color: CARD_COLORS[0].hex,
  font: "serif",
  headline: "Happy Birthday",
  greeting: "A wonderful year to you, Mira.",
  portrait: { kind: "initials", text: "MS" },
  ...overrides,
});

describe("drawing the card", () => {
  it.each(DESIGNS)("draws the %s design with the headline, the message and the initials", (design) => {
    const { context, texts, calls } = recordingContext();
    drawCard(context, spec({ design }), 0);
    expect(texts()).toEqual(["MS", "Happy Birthday", "A wonderful year to you, Mira."]);
    expect(calls.filter((c) => c.method === "save").length).toBe(
      calls.filter((c) => c.method === "restore").length,
    );
  });

  it.each(CARD_FONTS)("draws with the %s lettering", (font) => {
    const { context, texts } = recordingContext();
    drawCard(context, spec({ font }), 0);
    expect(texts()).toContain("Happy Birthday");
  });

  it("moves the decoration with time but not the words", () => {
    const still = recordingContext();
    const later = recordingContext();
    drawCard(still.context, spec(), 0);
    drawCard(later.context, spec(), 1.7);
    const where = (r: ReturnType<typeof recordingContext>, method: string) =>
      JSON.stringify(r.calls.filter((c) => c.method === method).map((c) => c.args));
    expect(where(later, "fillText")).toBe(where(still, "fillText"));
    expect(where(later, "translate")).not.toBe(where(still, "translate"));
  });

  it("draws a photo inside a circular clip when there is one", () => {
    const { context, calls, texts } = recordingContext();
    const image = {} as CanvasImageSource;
    drawCard(context, spec({ portrait: { kind: "photo", image } }), 0);
    const methods = calls.map((c) => c.method);
    const drawn = methods.indexOf("drawImage");
    expect(calls[drawn]?.args.slice(0, 1)).toEqual([image]);
    expect(methods.lastIndexOf("clip", drawn)).toBeGreaterThan(methods.lastIndexOf("arc", drawn) - 2);
    expect(texts()).not.toContain("MS");
  });

  it("leaves the portrait out when asked and gives the words the room", () => {
    const withPortrait = recordingContext();
    const without = recordingContext();
    drawCard(withPortrait.context, spec(), 0);
    drawCard(without.context, spec({ portrait: null }), 0);
    const headlineY = (r: ReturnType<typeof recordingContext>) =>
      Number(r.calls.find((c) => c.method === "fillText" && c.args[0] === "Happy Birthday")?.args[2]);
    expect(without.texts()).toEqual(["Happy Birthday", "A wonderful year to you, Mira."]);
    expect(headlineY(without)).toBeLessThan(headlineY(withPortrait));
  });

  it("wraps a long message onto several lines inside the card", () => {
    const { context, calls } = recordingContext();
    const greeting = "May your days be bright as candle flames and your nights be calm. ".repeat(6);
    drawCard(context, spec({ greeting }), 0);
    const lines = calls.filter((c) => c.method === "fillText").slice(2);
    expect(lines.length).toBeGreaterThan(4);
    for (const line of lines) {
      expect(Number(line.args[2])).toBeLessThan(1350 - 150);
    }
  });

  it("darkens a pale card colour until the headline is legible, and leaves a strong one alone", () => {
    for (const { hex } of CARD_COLORS) {
      expect(contrastRatio(legibleOn(hex, "#fffaf3"), "#fffaf3")).toBeGreaterThanOrEqual(3);
    }
    expect(legibleOn("#c2255c", "#fffaf3")).toBe("#c2255c");
    expect(legibleOn("#e0a100", "#fffaf3")).not.toBe("#e0a100");
  });

  it("blends colours channel by channel", () => {
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mix("#c2255c", "#ffffff", 0)).toBe("#c2255c");
    expect(mix("#c2255c", "#ffffff", 1)).toBe("#ffffff");
  });
});

describe("Card tab", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const mira = makePerson({ id: "mira", name: "Mira Solanki", birthday: { month: 12, day: 4, year: 1996 } });

  it("offers the designs, colours and lettering, and describes the card to a screen reader", async () => {
    const { user } = await renderApp("/people/mira/card", { people: [mira] });
    expect(
      await screen.findAllByRole("radio", {
        name: /Confetti|Balloons|Sunrise|Starry night|Botanical|Stripes/,
      }),
    ).toHaveLength(6);
    expect(
      screen.getAllByRole("radio", { name: /Raspberry|Tangerine|Sunflower|Emerald|Ocean|Violet/ }),
    ).toHaveLength(6);
    expect(screen.getAllByRole("radio", { name: /Serif|Handwritten|Clean|Typewriter/ })).toHaveLength(4);

    await user.click(screen.getByRole("radio", { name: "Starry night" }));
    const message = screen.getByLabelText("Message");
    await user.clear(message);
    await user.type(message, "See you at eight.");
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(
      "Card preview, Starry night design. It says: Happy Birthday. See you at eight.",
    );
  });

  it("saves the card as a PNG named after the person", async () => {
    const drawn: string[] = [];
    const { context, texts } = recordingContext();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => context);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => {
      drawn.push(...texts());
      callback(new Blob(["png"], { type: "image/png" }));
    });
    let saved: { name: string; type: string } | undefined;
    URL.createObjectURL = (blob: Blob) => {
      saved = { name: "", type: blob.type };
      return "blob:card";
    };
    URL.revokeObjectURL = () => undefined;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click(
      this: HTMLAnchorElement,
    ) {
      if (saved) saved.name = this.download;
    });

    const { user } = await renderApp("/people/mira/card", { people: [mira] });
    await user.click(await screen.findByRole("button", { name: "Download PNG" }));

    await waitFor(() => {
      expect(saved).toEqual({ name: "mira-solanki-birthday-card.png", type: "image/png" });
    });
    expect(drawn).toContain("Happy Birthday");
    expect(drawn.join(" ")).toContain("Happy birthday, Mira!");
    expect(await screen.findByText("Card saved as a PNG")).toBeTruthy();
  });
});
