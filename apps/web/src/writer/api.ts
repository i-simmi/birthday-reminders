import { ruleGiftIdeas, templateGreetings } from "@birthday/offline";
import {
  ErrorResponseSchema,
  type FallbackReason,
  type GiftIdea,
  type GiftRequestInput,
  GiftRequestSchema,
  GiftResponseSchema,
  type GreetingRequestInput,
  GreetingRequestSchema,
  GreetingResponseSchema,
} from "@birthday/shared";
import type { z } from "zod";

/** Where the text on screen came from, and one sentence to show the person when it was not the model. */
export interface Provenance {
  source: "claude" | "templates";
  notice: string | null;
}

export type GreetingAnswer = Provenance & { variants: string[] };
export type GiftAnswer = Provenance & { ideas: GiftIdea[] };

const TIMEOUT_MS = 30_000;

const FALLBACK_NOTICES: Record<FallbackReason, string> = {
  refusal: "The AI declined to write this one, so these come from the built-in templates.",
  truncated: "The AI's answer was cut short, so these come from the built-in templates.",
  invalid_output: "The AI's answer could not be used, so these come from the built-in templates.",
  unavailable: "The AI service did not answer, so these come from the built-in templates.",
};
const NO_KEY_NOTICE = "This server runs without an AI key, so these come from the built-in templates.";
const OFFLINE_NOTICE =
  "The server could not be reached, so these were made on this device from the built-in templates.";
const LIMIT_NOTICES: Record<string, string> = {
  spend_cap_reached:
    "Today's AI budget is used up, so these come from the built-in templates. The budget resets at midnight UTC.",
  rate_limited:
    "Too many requests in the last minute, so these come from the built-in templates. Try the AI again shortly.",
};

/** A request the server rejected as invalid. The message is the server's own and safe to show. */
export class WriterInputError extends Error {}

type ServerAnswer<T> = { kind: "answer"; data: T } | { kind: "use_templates"; notice: string };

/**
 * Posts to the API. Anything that means "no model answer right now" (offline, a timeout, a 5xx, the
 * rate limit, the spend cap) comes back as "use_templates" with the sentence to show; the caller then
 * builds the same templates the server would have used. Only a 400 is an error.
 */
async function post<S extends z.ZodType>(
  path: string,
  body: unknown,
  schema: S,
  signal: AbortSignal,
): Promise<ServerAnswer<z.output<S>>> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
    });
  } catch (error) {
    // The person left the page or pressed the button again: that is not a reason to show templates.
    if (signal.aborted) throw error;
    return { kind: "use_templates", notice: OFFLINE_NOTICE };
  }

  const json: unknown = await response.json().catch(() => undefined);
  if (response.ok) {
    const parsed = schema.safeParse(json);
    return parsed.success
      ? { kind: "answer", data: parsed.data }
      : { kind: "use_templates", notice: OFFLINE_NOTICE };
  }
  const failure = ErrorResponseSchema.safeParse(json);
  if (response.status === 400 && failure.success) throw new WriterInputError(failure.data.error.message);
  const limit = failure.success ? LIMIT_NOTICES[failure.data.error.code] : undefined;
  return { kind: "use_templates", notice: limit ?? OFFLINE_NOTICE };
}

const noticeFor = (source: "claude" | "templates", reason: FallbackReason | null) =>
  source === "claude" ? null : reason ? FALLBACK_NOTICES[reason] : NO_KEY_NOTICE;

export async function writeGreetings(
  input: GreetingRequestInput,
  signal: AbortSignal,
): Promise<GreetingAnswer> {
  const answer = await post("/api/greetings", input, GreetingResponseSchema, signal);
  if (answer.kind === "use_templates") {
    return {
      variants: templateGreetings(GreetingRequestSchema.parse(input)),
      source: "templates",
      notice: answer.notice,
    };
  }
  const { variants, source, fallbackReason } = answer.data;
  return { variants, source, notice: noticeFor(source, fallbackReason) };
}

export async function suggestGifts(input: GiftRequestInput, signal: AbortSignal): Promise<GiftAnswer> {
  const answer = await post("/api/gift-ideas", input, GiftResponseSchema, signal);
  if (answer.kind === "use_templates") {
    return {
      ideas: ruleGiftIdeas(GiftRequestSchema.parse(input)),
      source: "templates",
      notice: answer.notice,
    };
  }
  const { ideas, source, fallbackReason } = answer.data;
  return { ideas, source, notice: noticeFor(source, fallbackReason) };
}
