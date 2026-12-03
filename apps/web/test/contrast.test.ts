import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCENTS, AVATAR_COLORS } from "../src/people/schema.ts";
import { contrastRatio, readableOn } from "../src/theme/contrast.ts";

// Vitest runs each package from its own folder. The file is read from disk because Vitest stubs CSS imports.
const css = readFileSync("src/styles/tokens.css", "utf8");

/** The custom properties declared in the rule with exactly this selector. */
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`no rule for ${selector}`);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)].map((m): [string, string] => [
      m[1] ?? "",
      m[2] ?? "",
    ]),
  );
}

const TEXT = 4.5;
// WCAG 1.4.11: the boundary of a control, and a focus ring, need 3:1 against what is next to them.
const UI = 3;

describe("contrast maths", () => {
  it("matches the reference values for black, white and mid grey", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
    expect(contrastRatio("#ffffff", "#ffffff")).toBe(1);
  });

  it("picks dark text for a pale card and white for a deep one", () => {
    expect(readableOn("#fbe7a8")).toBe("#1f1a2e");
    expect(readableOn("#1d5fd1")).toBe("#ffffff");
  });
});

describe.each(["light", "dark"] as const)("%s theme", (theme) => {
  const base = tokens(`[data-theme="${theme}"]`);
  const backgrounds = ["bg", "surface", "sunken"] as const;

  it.each(backgrounds)("body and muted text pass AA on %s", (background) => {
    expect(contrastRatio(base["ink"]!, base[background]!)).toBeGreaterThanOrEqual(TEXT);
    expect(contrastRatio(base["ink-muted"]!, base[background]!)).toBeGreaterThanOrEqual(TEXT);
    expect(contrastRatio(base["danger"]!, base[background]!)).toBeGreaterThanOrEqual(TEXT);
  });

  it("input borders are visible against every background", () => {
    for (const background of backgrounds) {
      expect(contrastRatio(base["line-strong"]!, base[background]!)).toBeGreaterThanOrEqual(UI);
    }
  });

  it("the milestone chip is readable", () => {
    expect(contrastRatio(base["milestone-ink"]!, base["milestone-bg"]!)).toBeGreaterThanOrEqual(TEXT);
  });

  describe.each(ACCENTS)("accent %s", (accent) => {
    const a = tokens(`[data-theme="${theme}"][data-accent="${accent}"]`);

    it("button text passes AA on the accent fill", () => {
      expect(contrastRatio(a["on-accent"]!, a["accent"]!)).toBeGreaterThanOrEqual(TEXT);
    });

    it("accent-coloured text passes AA on every background and on the soft tint", () => {
      for (const background of backgrounds) {
        expect(contrastRatio(a["accent-text"]!, base[background]!)).toBeGreaterThanOrEqual(TEXT);
      }
      expect(contrastRatio(a["accent-text"]!, a["accent-soft"]!)).toBeGreaterThanOrEqual(TEXT);
    });

    it("normal and muted text pass AA on the soft tint", () => {
      expect(contrastRatio(base["ink"]!, a["accent-soft"]!)).toBeGreaterThanOrEqual(TEXT);
      expect(contrastRatio(base["ink-muted"]!, a["accent-soft"]!)).toBeGreaterThanOrEqual(TEXT);
    });

    it("the focus ring and filled controls stand out from the page", () => {
      for (const background of backgrounds) {
        expect(contrastRatio(a["accent"]!, base[background]!)).toBeGreaterThanOrEqual(UI);
      }
    });
  });
});

describe("initials avatars", () => {
  const root = tokens(":root");
  it.each(AVATAR_COLORS)("%s initials pass AA", (color) => {
    expect(contrastRatio(root[`avatar-${color}-ink`]!, root[`avatar-${color}-bg`]!)).toBeGreaterThanOrEqual(
      TEXT,
    );
  });
});
