// Opt-in live check of the Claude path. Each run is one real, billed request, so run it by hand.
// Usage: pnpm --filter @birthday/api smoke:claude greeting '{"tone":"funny","language":"es"}'
//        pnpm --filter @birthday/api smoke:claude gifts '{"budget":"small"}'
import Anthropic from "@anthropic-ai/sdk";
import { GiftRequestSchema, GreetingRequestSchema } from "@birthday/shared";
import { loadConfig } from "../src/config.ts";
import { costUsd } from "../src/prices.ts";
import { createAnthropicCall, createClaudeWriter } from "../src/writer/claude.ts";

const config = loadConfig(process.env);
const [task, overridesJson = "{}"] = process.argv.slice(2);

if (!config.anthropicApiKey) {
  process.stderr.write("Set ANTHROPIC_API_KEY to run the live check.\n");
  process.exit(1);
}
if (task !== "greeting" && task !== "gifts") {
  process.stderr.write('Say what to check: smoke:claude greeting|gifts [\'{"field":"override"}\']\n');
  process.exit(1);
}

const person = { relationship: "friend", interests: ["gardening", "jazz"], turning: 40 };
const overrides = JSON.parse(overridesJson) as Record<string, unknown>;
const writer = createClaudeWriter(
  createAnthropicCall(new Anthropic({ apiKey: config.anthropicApiKey, maxRetries: 1 }), {
    model: config.anthropicModel,
    timeoutMs: config.modelTimeoutMs,
  }),
);
const signal = AbortSignal.timeout(config.modelTimeoutMs);

const outcome =
  task === "greeting"
    ? await writer.greetings(
        GreetingRequestSchema.parse({
          ...person,
          name: "Mira",
          tone: "warm",
          length: "medium",
          language: "en",
          ...overrides,
        }),
        signal,
      )
    : await writer.giftIdeas(GiftRequestSchema.parse({ ...person, budget: "medium", ...overrides }), signal);

const report = {
  model: config.anthropicModel,
  task,
  overrides,
  outcome,
  costUsd: costUsd(config.anthropicModel, outcome.inputTokens, outcome.outputTokens),
};
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
