import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.ts";

describe("configuration", () => {
  it("applies defaults and treats an empty key as not set", () => {
    expect(loadConfig({ ANTHROPIC_API_KEY: "  " })).toMatchObject({
      anthropicApiKey: undefined,
      anthropicModel: "claude-haiku-5-5",
      port: 8787,
      rateLimitPerMinute: 12,
      dailySpendCapUsd: 1,
      corsOrigins: ["http://localhost:5173"],
      webDist: undefined,
    });
  });

  it("splits the CORS allowlist on commas", () => {
    expect(loadConfig({ CORS_ORIGINS: "https://a.example, https://b.example ," }).corsOrigins).toEqual([
      "https://a.example",
      "https://b.example",
    ]);
  });

  it("lists every bad value at once, so one restart shows all of them", () => {
    expect(() => loadConfig({ PORT: "eighty", RATE_LIMIT_PER_MINUTE: "0", LOG_LEVEL: "loud" })).toThrow(
      /PORT[\s\S]*LOG_LEVEL[\s\S]*RATE_LIMIT_PER_MINUTE/,
    );
  });

  it("refuses a model that has no listed price when a key is set", () => {
    expect(() => loadConfig({ ANTHROPIC_API_KEY: "sk-test", ANTHROPIC_MODEL: "claude-mystery" })).toThrow(
      /no price is listed for claude-mystery/,
    );
  });
});
