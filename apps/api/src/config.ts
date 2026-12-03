import { z } from "zod";
import { MODEL_PRICES } from "./prices.ts";

export interface Config {
  anthropicApiKey: string | undefined;
  anthropicModel: string;
  modelTimeoutMs: number;
  port: number;
  logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
  corsOrigins: string[];
  trustProxy: boolean;
  maxBodyBytes: number;
  rateLimitPerMinute: number;
  dailySpendCapUsd: number;
  webDist: string | undefined;
}

// An empty value in .env.example means "not set", not an empty key.
const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

const integer = (min: number, max: number, fallback: number) =>
  z.coerce.number().int().min(min).max(max).default(fallback);

const EnvSchema = z
  .object({
    ANTHROPIC_API_KEY: optionalString,
    ANTHROPIC_MODEL: z.string().trim().default("claude-haiku-5-5"),
    MODEL_TIMEOUT_MS: integer(1000, 60000, 20000),
    PORT: integer(1, 65535, 8787),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
    CORS_ORIGINS: z
      .string()
      .default("http://localhost:5173")
      .transform((value) =>
        value
          .split(",")
          .map((origin) => origin.trim())
          .filter((origin) => origin.length > 0),
      ),
    TRUST_PROXY: z.enum(["true", "false"]).default("false"),
    MAX_BODY_BYTES: integer(512, 65536, 8192),
    RATE_LIMIT_PER_MINUTE: integer(1, 1000, 12),
    DAILY_SPEND_CAP_USD: z.coerce.number().positive().max(1000).default(1),
    WEB_DIST: optionalString,
  })
  .superRefine((env, ctx) => {
    if (env.ANTHROPIC_API_KEY && !(env.ANTHROPIC_MODEL in MODEL_PRICES)) {
      ctx.addIssue({
        code: "custom",
        path: ["ANTHROPIC_MODEL"],
        message: `no price is listed for ${env.ANTHROPIC_MODEL}; add it to src/prices.ts first`,
      });
    }
  })
  .transform((env): Config => ({
    anthropicApiKey: env.ANTHROPIC_API_KEY,
    anthropicModel: env.ANTHROPIC_MODEL,
    modelTimeoutMs: env.MODEL_TIMEOUT_MS,
    port: env.PORT,
    logLevel: env.LOG_LEVEL,
    corsOrigins: env.CORS_ORIGINS,
    trustProxy: env.TRUST_PROXY === "true",
    maxBodyBytes: env.MAX_BODY_BYTES,
    rateLimitPerMinute: env.RATE_LIMIT_PER_MINUTE,
    dailySpendCapUsd: env.DAILY_SPEND_CAP_USD,
    webDist: env.WEB_DIST,
  }));

/**
 * Reads and checks the environment once at start-up. A bad value stops the process with a list of
 * every problem, so nobody finds out about a typo in a live request.
 */
export function loadConfig(source: Record<string, string | undefined>): Config {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid configuration:\n${lines.join("\n")}`);
  }
  return parsed.data;
}
