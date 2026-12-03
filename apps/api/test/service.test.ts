import { describe, expect, it } from "vitest";
import { AppError } from "../src/errors.ts";
import { createSpendCap } from "../src/limits.ts";
import { createClaudeWriter } from "../src/writer/claude.ts";
import { createClaudeBackedWriter, createTemplateWriter } from "../src/writer/service.ts";
import {
  fakeModel,
  fiveIdeas,
  giftRequest,
  greetingRequest,
  signal,
  silentLogger,
  threeGreetings,
} from "./helpers.ts";

function claudeWriter(model: ReturnType<typeof fakeModel>, capUsd = 1) {
  const spendCap = createSpendCap({ capUsd });
  const writer = createClaudeBackedWriter({
    claude: createClaudeWriter(model.call),
    model: "claude-haiku-5-5",
    spendCap,
    logger: silentLogger,
  });
  return { writer, spendCap };
}

describe("template writer", () => {
  it("answers from templates and says so", async () => {
    const writer = createTemplateWriter();
    const greetings = await writer.greetings(greetingRequest(), signal);
    expect(greetings).toMatchObject({ source: "templates", fallbackReason: null, usage: null });
    expect(greetings.variants).toHaveLength(3);
    const gifts = await writer.giftIdeas(giftRequest(), signal);
    expect(gifts).toMatchObject({ source: "templates", fallbackReason: null, usage: null });
  });
});

describe("Claude-backed writer", () => {
  it("returns the model's greetings with the cost of the call", async () => {
    const { writer, spendCap } = claudeWriter(fakeModel());
    const response = await writer.greetings(greetingRequest(), signal);
    // 600 input at $0.10 and 200 output at $0.50 per million.
    expect(response).toEqual({
      variants: threeGreetings.variants,
      source: "claude",
      fallbackReason: null,
      usage: { inputTokens: 600, outputTokens: 200, costUsd: 0.00016 },
    });
    expect(spendCap.spentToday()).toBeCloseTo(0.00016, 10);
  });

  it("returns the model's gift ideas", async () => {
    const { writer } = claudeWriter(fakeModel({}, fiveIdeas));
    expect(await writer.giftIdeas(giftRequest(), signal)).toMatchObject({
      source: "claude",
      ideas: fiveIdeas.ideas,
    });
  });

  it.each(["refusal", "max_tokens"])(
    "falls back to templates on %s and still counts the tokens",
    async (stopReason) => {
      const { writer, spendCap } = claudeWriter(fakeModel({ stopReason }));
      const response = await writer.greetings(greetingRequest(), signal);
      expect(response.source).toBe("templates");
      expect(response.fallbackReason).toBe(stopReason === "refusal" ? "refusal" : "truncated");
      expect(response.variants).toHaveLength(3);
      expect(response.variants[0]).toContain("Mira");
      expect(response.usage?.costUsd).toBeCloseTo(0.00016, 10);
      expect(spendCap.spentToday()).toBeGreaterThan(0);
    },
  );

  it("falls back to the gift rules when the ideas are unusable", async () => {
    const { writer } = claudeWriter(fakeModel({ text: "not json" }));
    const response = await writer.giftIdeas(giftRequest(), signal);
    expect(response).toMatchObject({ source: "templates", fallbackReason: "invalid_output" });
    expect(response.ideas.length).toBeGreaterThanOrEqual(3);
  });

  it("answers 429 once the daily budget is used, without calling the model", async () => {
    const model = fakeModel();
    const { writer, spendCap } = claudeWriter(model, 0.0001);
    await writer.greetings(greetingRequest(), signal);
    expect(spendCap.isExceeded()).toBe(true);

    const second = writer.greetings(greetingRequest(), signal);
    await expect(second).rejects.toBeInstanceOf(AppError);
    await expect(second).rejects.toMatchObject({ status: 429, code: "spend_cap_reached" });
    await expect(writer.giftIdeas(giftRequest(), signal)).rejects.toMatchObject({ status: 429 });
    expect(model.requests).toHaveLength(1);
  });
});
