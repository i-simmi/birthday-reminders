import { z } from "zod";

export const RELATIONSHIPS = ["family", "friend", "colleague", "other"] as const;
export type Relationship = (typeof RELATIONSHIPS)[number];

export const TONES = ["warm", "funny", "formal", "poetic", "text"] as const;
export type Tone = (typeof TONES)[number];
export const TONE_LABELS: Record<Tone, string> = {
  warm: "Warm",
  funny: "Funny",
  formal: "Formal",
  poetic: "Poetic",
  text: "Short text message",
};

export const LENGTHS = ["short", "medium", "long"] as const;
export type Length = (typeof LENGTHS)[number];

export const LANGUAGES = ["en", "hi", "es", "fr"] as const;
export type Language = (typeof LANGUAGES)[number];
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: "English",
  hi: "Hindi",
  es: "Spanish",
  fr: "French",
};

export const BUDGETS = ["small", "medium", "generous"] as const;
export type Budget = (typeof BUDGETS)[number];
export const BUDGET_LABELS: Record<Budget, string> = {
  small: "Small",
  medium: "Medium",
  generous: "Generous",
};

/** Caps on what the browser may send about a person. The API rejects anything over them. */
export const LIMITS = {
  nameChars: 60,
  interestChars: 30,
  interests: 8,
  greetingChars: 1200,
} as const;

const Interests = z.array(z.string().trim().min(1).max(LIMITS.interestChars)).max(LIMITS.interests);
const Turning = z.number().int().min(0).max(130);

export const GreetingRequestSchema = z.strictObject({
  name: z.string().trim().min(1).max(LIMITS.nameChars),
  relationship: z.enum(RELATIONSHIPS),
  interests: Interests.default([]),
  /** The age the person is turning, when the birth year is known. */
  turning: Turning.optional(),
  tone: z.enum(TONES),
  length: z.enum(LENGTHS),
  language: z.enum(LANGUAGES),
  /** Three for a fresh set, one when the person asks to replace a single variant. */
  count: z.union([z.literal(1), z.literal(3)]).default(3),
  /** Variants already on screen, so a replacement is not a repeat. */
  avoid: z.array(z.string().max(LIMITS.greetingChars)).max(3).default([]),
  /** Rotates the offline templates; each "regenerate" sends the next number. */
  variation: z.number().int().min(0).max(10_000).default(0),
});
export type GreetingRequest = z.infer<typeof GreetingRequestSchema>;
export type GreetingRequestInput = z.input<typeof GreetingRequestSchema>;

export const GiftRequestSchema = z.strictObject({
  relationship: z.enum(RELATIONSHIPS),
  interests: Interests.default([]),
  turning: Turning.optional(),
  budget: z.enum(BUDGETS),
});
export type GiftRequest = z.infer<typeof GiftRequestSchema>;
export type GiftRequestInput = z.input<typeof GiftRequestSchema>;

export const FALLBACK_REASONS = ["refusal", "truncated", "invalid_output", "unavailable"] as const;
export type FallbackReason = (typeof FALLBACK_REASONS)[number];

const UsageSchema = z.object({
  inputTokens: z.number(),
  outputTokens: z.number(),
  costUsd: z.number(),
});
export type Usage = z.infer<typeof UsageSchema>;

/** Where an answer came from. "templates" is the offline stand-in, with the reason when the model was tried first. */
const Provenance = {
  source: z.enum(["claude", "templates"]),
  fallbackReason: z.enum(FALLBACK_REASONS).nullable(),
  usage: UsageSchema.nullable(),
};

export const GreetingResponseSchema = z.object({
  variants: z.array(z.string().min(1)).min(1).max(3),
  ...Provenance,
});
export type GreetingResponse = z.infer<typeof GreetingResponseSchema>;

export const GiftIdeaSchema = z.object({
  title: z.string().trim().min(1).max(80),
  reason: z.string().trim().min(1).max(240),
  /** A tier, never an amount: nobody here knows what anything costs today. */
  priceRange: z.enum(BUDGETS),
});
export type GiftIdea = z.infer<typeof GiftIdeaSchema>;

export const GiftResponseSchema = z.object({
  ideas: z.array(GiftIdeaSchema).min(1).max(6),
  ...Provenance,
});
export type GiftResponse = z.infer<typeof GiftResponseSchema>;

export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
  writer: z.enum(["claude", "templates"]),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const ErrorResponseSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});
