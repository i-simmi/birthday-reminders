import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { isMilestone } from "@birthday/dates";
import {
  BUDGETS,
  LIMITS,
  type FallbackReason,
  type GiftIdea,
  GiftIdeaSchema,
  type GiftRequest,
  type GreetingRequest,
} from "@birthday/shared";
import { z } from "zod";
import { GIFT_SYSTEM, GREETING_SYSTEM, giftUserMessage, greetingUserMessage } from "./prompts.ts";

/*
 * The shapes sent to the API as the structured-output format. They are kept loose on purpose: length
 * and count limits are not something the JSON schema can enforce, so this code checks them itself
 * after the answer arrives.
 */
export const GreetingOutputSchema = z.object({ variants: z.array(z.string()) });
export const GiftOutputSchema = z.object({
  ideas: z.array(z.object({ title: z.string(), reason: z.string(), priceRange: z.enum(BUDGETS) })),
});

/** What one call to the model produced, before any checking. */
export interface ModelReply {
  stopReason: string | null;
  text: string | null;
  inputTokens: number;
  outputTokens: number;
}

export interface ModelRequest {
  system: string;
  user: string;
  format: ReturnType<typeof zodOutputFormat>;
}

/** The seam between the writer and the network. Tests pass a fake; the server passes the SDK. */
export type ModelCall = (request: ModelRequest, signal: AbortSignal) => Promise<ModelReply>;

export type ClaudeOutcome<T> =
  | { ok: true; value: T; inputTokens: number; outputTokens: number }
  | { ok: false; reason: FallbackReason; inputTokens: number; outputTokens: number };

export interface ClaudeWriter {
  greetings(request: GreetingRequest, signal: AbortSignal): Promise<ClaudeOutcome<string[]>>;
  giftIdeas(request: GiftRequest, signal: AbortSignal): Promise<ClaudeOutcome<GiftIdea[]>>;
}

// The prompt forbids prices and links, and this is the check that it listened.
const PRICE_OR_LINK = /[$€£₹¥]|\b\d+\s?(usd|eur|gbp|inr|rs|rupees|dollars|euros|pounds)\b|https?:|www\./i;

function readGreetings(json: unknown, count: number): string[] | null {
  const parsed = GreetingOutputSchema.safeParse(json);
  if (!parsed.success) return null;
  const variants = parsed.data.variants
    .map((text) => text.trim())
    .filter((text) => text.length > 0 && text.length <= LIMITS.greetingChars);
  return variants.length >= count ? variants.slice(0, count) : null;
}

function readGiftIdeas(json: unknown): GiftIdea[] | null {
  const parsed = GiftOutputSchema.safeParse(json);
  if (!parsed.success) return null;
  const ideas = parsed.data.ideas
    .map((idea) => GiftIdeaSchema.safeParse(idea))
    .flatMap((idea) => (idea.success ? [idea.data] : []))
    .filter((idea) => !PRICE_OR_LINK.test(`${idea.title} ${idea.reason}`));
  // One bad idea out of five is dropped; a mostly unusable list is not shown at all.
  return ideas.length >= 3 ? ideas.slice(0, 6) : null;
}

const NO_TOKENS = { inputTokens: 0, outputTokens: 0 };

async function ask<T>(
  call: ModelCall,
  request: ModelRequest,
  signal: AbortSignal,
  read: (json: unknown) => T | null,
): Promise<ClaudeOutcome<T>> {
  let reply: ModelReply;
  try {
    reply = await call(request, signal);
  } catch (error) {
    // Only the SDK's own API errors (including its timeout) mean "the model is unavailable". Anything else is a bug.
    if (error instanceof Anthropic.APIError) return { ok: false, reason: "unavailable", ...NO_TOKENS };
    throw error;
  }
  const usage = { inputTokens: reply.inputTokens, outputTokens: reply.outputTokens };

  if (reply.stopReason === "refusal") return { ok: false, reason: "refusal", ...usage };
  if (reply.stopReason === "max_tokens") return { ok: false, reason: "truncated", ...usage };
  if (reply.stopReason !== "end_turn" || reply.text === null)
    return { ok: false, reason: "invalid_output", ...usage };

  let json: unknown;
  try {
    json = JSON.parse(reply.text);
  } catch {
    return { ok: false, reason: "invalid_output", ...usage };
  }
  const value = read(json);
  return value === null ? { ok: false, reason: "invalid_output", ...usage } : { ok: true, value, ...usage };
}

/** Writes greetings and gift ideas with the model, or says why its answer cannot be used. */
export function createClaudeWriter(call: ModelCall): ClaudeWriter {
  return {
    greetings(request, signal) {
      const milestone = request.turning !== undefined && isMilestone(request.turning);
      return ask(
        call,
        {
          system: GREETING_SYSTEM,
          user: greetingUserMessage(request, milestone),
          format: zodOutputFormat(GreetingOutputSchema),
        },
        signal,
        (json) => readGreetings(json, request.count),
      );
    },
    giftIdeas(request, signal) {
      const milestone = request.turning !== undefined && isMilestone(request.turning);
      return ask(
        call,
        {
          system: GIFT_SYSTEM,
          user: giftUserMessage(request, milestone),
          format: zodOutputFormat(GiftOutputSchema),
        },
        signal,
        readGiftIdeas,
      );
    },
  };
}

/** The part of the SDK client this module uses, so a fake can stand in for it. */
export interface MessagesClient {
  messages: {
    create(
      body: Anthropic.MessageCreateParamsNonStreaming,
      options?: Anthropic.RequestOptions,
    ): Promise<Anthropic.Message>;
  };
}

/**
 * Calls Claude through the official SDK. The answer format is a JSON schema (structured output), and
 * the request sends no sampling settings and no tool choice, which current models reject. Thinking is
 * left to the model at low effort; its tokens count towards max_tokens, hence the headroom.
 */
export function createAnthropicCall(
  client: MessagesClient,
  options: { model: string; timeoutMs: number },
): ModelCall {
  return async ({ system, user, format }, signal) => {
    const message = await client.messages.create(
      {
        model: options.model,
        max_tokens: 4000,
        system,
        messages: [{ role: "user", content: user }],
        output_config: { effort: "low", format },
      },
      { signal, timeout: options.timeoutMs },
    );
    const textBlock = message.content.find((block) => block.type === "text");
    return {
      stopReason: message.stop_reason,
      text: textBlock ? textBlock.text : null,
      inputTokens: message.usage.input_tokens,
      outputTokens: message.usage.output_tokens,
    };
  };
}
