import { BUDGETS, GiftIdeaSchema, GiftRequestSchema, type GiftRequestInput } from "@birthday/shared";
import { describe, expect, it } from "vitest";
import { ruleGiftIdeas } from "../src/index.ts";

const request = (overrides: Partial<GiftRequestInput> = {}) =>
  GiftRequestSchema.parse({
    relationship: "friend",
    interests: ["Gardening", "sci-fi books"],
    budget: "medium",
    ...overrides,
  });

describe("rule-based gift ideas", () => {
  it("leads with one idea per matched interest and says which interest", () => {
    const ideas = ruleGiftIdeas(request());
    expect(ideas[0]!.reason).toBe("Because of their interest in Gardening.");
    expect(ideas[0]!.title).toMatch(/secateurs|pot/);
    expect(ideas[1]!.reason).toBe("Because of their interest in sci-fi books.");
  });

  it.each(BUDGETS)("keeps every idea in the %s price range and within the schema", (budget) => {
    const ideas = ruleGiftIdeas(request({ budget }));
    expect(ideas.length).toBeGreaterThanOrEqual(3);
    expect(ideas.length).toBeLessThanOrEqual(5);
    for (const idea of ideas) {
      expect(idea.priceRange).toBe(budget);
      expect(GiftIdeaSchema.safeParse(idea).success).toBe(true);
    }
  });

  it("never names a price, a currency or a link", () => {
    for (const budget of BUDGETS) {
      for (const relationship of ["family", "friend", "colleague", "other"] as const) {
        const text = JSON.stringify(
          ruleGiftIdeas(request({ budget, relationship, interests: ["coffee", "yoga", "chess"] })),
        );
        expect(text).not.toMatch(/[$€£₹]|\d+\s?(usd|eur|inr|rs)|https?:|www\./i);
      }
    }
  });

  it("still answers when no interest matches", () => {
    const ideas = ruleGiftIdeas(
      request({ interests: ["quantum chromodynamics"], relationship: "colleague" }),
    );
    expect(ideas[0]!.reason).toBe("A safe choice for a colleague.");
    expect(ideas).toHaveLength(3);
  });

  it("adds a keepsake at a milestone age", () => {
    const ideas = ruleGiftIdeas(request({ turning: 50 }));
    expect(ideas.some((idea) => idea.title.includes("marks 50"))).toBe(true);
    expect(ruleGiftIdeas(request({ turning: 51 })).some((idea) => idea.title.includes("marks"))).toBe(false);
  });

  it("does not repeat an idea when two interests share a category", () => {
    const ideas = ruleGiftIdeas(request({ interests: ["running", "yoga", "cycling"] }));
    expect(new Set(ideas.map((idea) => idea.title)).size).toBe(ideas.length);
  });
});
