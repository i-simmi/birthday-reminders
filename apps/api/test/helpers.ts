import {
  GiftRequestSchema,
  GreetingRequestSchema,
  type GiftRequestInput,
  type GreetingRequestInput,
} from "@birthday/shared";
import type { ModelCall, ModelReply, ModelRequest } from "../src/writer/claude.ts";
import { createLogger } from "../src/logger.ts";

export const silentLogger = createLogger("silent");

export const greetingBody: GreetingRequestInput = {
  name: "Mira",
  relationship: "friend",
  interests: ["gardening", "jazz"],
  turning: 40,
  tone: "warm",
  length: "medium",
  language: "en",
};

export const giftBody: GiftRequestInput = {
  relationship: "friend",
  interests: ["gardening", "jazz"],
  turning: 40,
  budget: "medium",
};

export const greetingRequest = (overrides: Partial<GreetingRequestInput> = {}) =>
  GreetingRequestSchema.parse({ ...greetingBody, ...overrides });
export const giftRequest = (overrides: Partial<GiftRequestInput> = {}) =>
  GiftRequestSchema.parse({ ...giftBody, ...overrides });

export const threeGreetings = {
  variants: [
    "Happy 40th, Mira!",
    "Mira, forty looks good on you.",
    "To Mira, at forty: more jazz, more roses.",
  ],
};

export const fiveIdeas = {
  ideas: [
    { title: "A pair of quality secateurs", reason: "She gardens most weekends.", priceRange: "medium" },
    { title: "A jazz record", reason: "For her collection.", priceRange: "medium" },
    { title: "A seed subscription", reason: "New things to grow each season.", priceRange: "medium" },
    { title: "Concert tickets", reason: "A night of live jazz.", priceRange: "generous" },
    { title: "A memory jar", reason: "Forty notes for forty years.", priceRange: "small" },
  ],
};

/** A model call that answers with a fixed reply and remembers what it was asked. */
export function fakeModel(overrides: Partial<ModelReply> = {}, answer: unknown = threeGreetings) {
  const requests: ModelRequest[] = [];
  const call: ModelCall = (request) => {
    requests.push(request);
    return Promise.resolve({
      stopReason: "end_turn",
      text: JSON.stringify(answer),
      inputTokens: 600,
      outputTokens: 200,
      ...overrides,
    });
  };
  return { call, requests };
}

export const signal = new AbortController().signal;
