import Anthropic from "@anthropic-ai/sdk";
import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { createRateLimiter, createSpendCap } from "./limits.ts";
import { createLogger } from "./logger.ts";
import { createAnthropicCall, createClaudeWriter } from "./writer/claude.ts";
import { createClaudeBackedWriter, createTemplateWriter } from "./writer/service.ts";

const SHUTDOWN_GRACE_MS = 10_000;

let config: ReturnType<typeof loadConfig>;
try {
  config = loadConfig(process.env);
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}

const logger = createLogger(config.logLevel);

const writer = config.anthropicApiKey
  ? createClaudeBackedWriter({
      claude: createClaudeWriter(
        createAnthropicCall(new Anthropic({ apiKey: config.anthropicApiKey, maxRetries: 1 }), {
          model: config.anthropicModel,
          timeoutMs: config.modelTimeoutMs,
        }),
      ),
      model: config.anthropicModel,
      spendCap: createSpendCap({ capUsd: config.dailySpendCapUsd }),
      logger,
    })
  : createTemplateWriter();

const app = createApp({
  config,
  logger,
  writer,
  limiter: createRateLimiter({ limitPerMinute: config.rateLimitPerMinute }),
});

const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
  logger.info({ port: info.port, writer: writer.mode, web: config.webDist !== undefined }, "listening");
});

// Stop taking new requests on SIGTERM (what Docker sends) and let in-flight ones finish, with a time limit.
function shutdown(signal: NodeJS.Signals) {
  logger.info({ signal }, "shutting down");
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), SHUTDOWN_GRACE_MS).unref();
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
