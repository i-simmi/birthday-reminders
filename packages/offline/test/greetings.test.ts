import {
  GreetingRequestSchema,
  type GreetingRequestInput,
  LANGUAGES,
  LENGTHS,
  TONES,
} from "@birthday/shared";
import { describe, expect, it } from "vitest";
import { templateGreetings } from "../src/index.ts";
import { PHRASES } from "../src/phrases.ts";

const request = (overrides: Partial<GreetingRequestInput> = {}) =>
  GreetingRequestSchema.parse({
    name: "Mira",
    relationship: "friend",
    interests: ["gardening", "jazz"],
    turning: 34,
    tone: "warm",
    length: "medium",
    language: "en",
    ...overrides,
  });

describe("template greetings", () => {
  const combinations = LANGUAGES.flatMap((language) =>
    TONES.flatMap((tone) => LENGTHS.map((length) => ({ language, tone, length }))),
  );

  it.each(combinations)("gives three different $tone/$length greetings in $language", (combo) => {
    const variants = templateGreetings(request(combo));
    expect(variants).toHaveLength(3);
    expect(new Set(variants).size).toBe(3);
    for (const text of variants) {
      expect(text).toContain("Mira");
      expect(text).not.toMatch(/[{}]/);
      expect(text).not.toMatch(/\s{2,}/);
    }
  });

  it("is the same text for the same request", () => {
    expect(templateGreetings(request())).toEqual(templateGreetings(request()));
  });

  it("gets longer with the length setting", () => {
    const [short, medium, long] = LENGTHS.map((length) => templateGreetings(request({ length }))[0]!.length);
    expect(short).toBeLessThan(medium!);
    expect(medium).toBeLessThan(long!);
  });

  it("mentions the age, an interest and the relationship in a long greeting", () => {
    const [text] = templateGreetings(request({ length: "long", count: 1 }));
    expect(text).toContain("34");
    expect(text).toContain("gardening");
    expect(text).toContain("friend");
  });

  it("uses the milestone wording at a milestone age", () => {
    const [text] = templateGreetings(request({ turning: 40, length: "long", count: 1 }));
    expect(text).toContain("Turning 40 is a big one");
  });

  it("leaves the age out when it is not known, and for a newborn", () => {
    for (const turning of [undefined, 0]) {
      const [text] = templateGreetings(request({ turning, length: "long", count: 1 }));
      expect(text).not.toMatch(/\d/);
    }
  });

  it("works with no interests at all", () => {
    const variants = templateGreetings(request({ interests: [], length: "long" }));
    expect(variants).toHaveLength(3);
    expect(variants.join(" ")).not.toContain("  ");
  });

  it("gives a replacement that is not one of the variants on screen", () => {
    const onScreen = templateGreetings(request());
    const [replacement] = templateGreetings(request({ count: 1, avoid: onScreen, variation: 1 }));
    expect(onScreen).not.toContain(replacement);
  });

  it("uses the formal form of address in Spanish and French formal greetings", () => {
    const es = templateGreetings(
      request({ language: "es", tone: "formal", length: "long", relationship: "colleague" }),
    );
    const fr = templateGreetings(
      request({ language: "fr", tone: "formal", length: "long", relationship: "colleague" }),
    );
    expect(es.join(" ")).toContain("usted");
    expect(es.join(" ")).not.toMatch(/\b(te|ti|contigo|tu)\b/);
    expect(fr.join(" ")).toContain("vous");
    expect(fr.join(" ")).not.toMatch(/\b(te|toi|tu|ton)\b/);
  });

  it("writes Hindi in Devanagari", () => {
    const [text] = templateGreetings(request({ language: "hi", count: 1 }));
    expect(text).toMatch(/[ऀ-ॿ]/);
  });
});

describe("the phrase book", () => {
  it("has a name placeholder in every opener and enough openers for three variants", () => {
    for (const language of LANGUAGES) {
      for (const tone of TONES) {
        const { openers, age, milestone, interest } = PHRASES[language][tone];
        expect(openers.length).toBeGreaterThanOrEqual(3);
        for (const opener of openers) expect(opener).toContain("{name}");
        for (const line of [...age, ...milestone]) expect(line).toContain("{age}");
        for (const line of interest) expect(line).toContain("{interest}");
      }
    }
  });
});
