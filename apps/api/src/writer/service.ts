import { ruleGiftIdeas, templateGreetings } from "@birthday/offline";
import type { GiftRequest, GiftResponse, GreetingRequest, GreetingResponse } from "@birthday/shared";
import { AppError } from "../errors.ts";
import type { SpendCap } from "../limits.ts";
import type { Logger } from "../logger.ts";
import { costUsd } from "../prices.ts";
import type { ClaudeOutcome, ClaudeWriter } from "./claude.ts";

/** The provider seam: one implementation asks Claude, the other fills in templates. */
export interface Writer {
  readonly mode: "claude" | "templates";
  greetings(request: GreetingRequest, signal: AbortSignal): Promise<GreetingResponse>;
  giftIdeas(request: GiftRequest, signal: AbortSignal): Promise<GiftResponse>;
}

const OFFLINE = { source: "templates", fallbackReason: null, usage: null } as const;

/** The stand-in used when no key is configured. Deterministic, no network. */
export function createTemplateWriter(): Writer {
  return {
    mode: "templates",
    greetings: (request) => Promise.resolve({ variants: templateGreetings(request), ...OFFLINE }),
    giftIdeas: (request) => Promise.resolve({ ideas: ruleGiftIdeas(request), ...OFFLINE }),
  };
}

/**
 * Asks Claude, inside the daily budget. Once today's spend reaches the cap the request is refused with
 * 429 before any call is made. A refusal, a cut-off answer, a bad shape or an outage falls back to the
 * templates, and the response says so; the tokens of the failed call are still counted.
 */
export function createClaudeBackedWriter(deps: {
  claude: ClaudeWriter;
  model: string;
  spendCap: SpendCap;
  logger: Logger;
}): Writer {
  async function run<T, R>(
    task: string,
    call: () => Promise<ClaudeOutcome<T>>,
    onSuccess: (value: T) => R,
    onFallback: () => R,
  ) {
    if (deps.spendCap.isExceeded()) {
      throw new AppError(
        429,
        "spend_cap_reached",
        "Today's budget for the AI writer is used up. Template suggestions still work, and the budget resets at midnight UTC.",
      );
    }
    const outcome = await call();
    const usage = {
      inputTokens: outcome.inputTokens,
      outputTokens: outcome.outputTokens,
      costUsd: costUsd(deps.model, outcome.inputTokens, outcome.outputTokens),
    };
    deps.spendCap.record(usage.costUsd);

    if (outcome.ok) {
      deps.logger.info({ task, source: "claude", ...usage }, "model answer used");
      return { ...onSuccess(outcome.value), source: "claude" as const, fallbackReason: null, usage };
    }
    deps.logger.warn({ task, reason: outcome.reason, ...usage }, "model answer not used, using templates");
    return { ...onFallback(), source: "templates" as const, fallbackReason: outcome.reason, usage };
  }

  return {
    mode: "claude",
    greetings: (request, signal) =>
      run(
        "greetings",
        () => deps.claude.greetings(request, signal),
        (variants) => ({ variants }),
        () => ({ variants: templateGreetings(request) }),
      ),
    giftIdeas: (request, signal) =>
      run(
        "gift_ideas",
        () => deps.claude.giftIdeas(request, signal),
        (ideas) => ({ ideas }),
        () => ({ ideas: ruleGiftIdeas(request) }),
      ),
  };
}
