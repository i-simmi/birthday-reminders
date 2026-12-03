import { randomUUID } from "node:crypto";
import type { HealthResponse } from "@birthday/shared";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type Context, type Next } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import type { Config } from "./config.ts";
import { errorResponse } from "./errors.ts";
import type { RateLimiter } from "./limits.ts";
import type { Logger } from "./logger.ts";
import { writerRoutes } from "./routes/writer.ts";
import type { Writer } from "./writer/service.ts";

export interface AppDeps {
  config: Pick<Config, "corsOrigins" | "trustProxy" | "maxBodyBytes" | "webDist">;
  logger: Logger;
  writer: Writer;
  limiter: RateLimiter;
}

const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;

/** The address a rate limit is counted against. Forwarded headers are believed only when TRUST_PROXY is on. */
function clientAddress(c: Context, trustProxy: boolean): string {
  if (trustProxy) {
    const forwarded = c.req.header("x-forwarded-for");
    if (forwarded) return forwarded.split(",")[0]?.trim() ?? "unknown";
  }
  const node = c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined;
  return node?.incoming?.socket?.remoteAddress ?? "unknown";
}

/** Builds the HTTP application. Everything it needs comes in through `deps`, so tests can replace any part. */
export function createApp(deps: AppDeps) {
  const app = new Hono();

  app.use("*", async (c, next) => {
    const incoming = c.req.header("x-request-id");
    const requestId = incoming && REQUEST_ID.test(incoming) ? incoming : randomUUID();
    c.set("requestId", requestId);
    c.header("X-Request-Id", requestId);
    const started = performance.now();
    await next();
    deps.logger.info(
      {
        requestId,
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: Math.round(performance.now() - started),
      },
      "request",
    );
  });

  app.use(
    "*",
    secureHeaders({
      // The page loads nothing from other origins. Inline style attributes carry per-person avatar
      // colours, and photos live in the browser as data: and blob: URLs.
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "blob:"],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        workerSrc: ["'self'"],
        manifestSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"],
      },
    }),
  );
  app.use(
    "/api/*",
    cors({
      origin: (origin) => (deps.config.corsOrigins.includes(origin) ? origin : null),
      allowMethods: ["GET", "POST"],
    }),
  );
  app.use(
    "/api/*",
    bodyLimit({
      maxSize: deps.config.maxBodyBytes,
      onError: (c) =>
        c.json({ error: { code: "body_too_large", message: "The request body is too large." } }, 413),
    }),
  );

  const limited = async (c: Context, next: Next) => {
    const decision = deps.limiter.consume(clientAddress(c, deps.config.trustProxy));
    if (!decision.allowed) {
      c.header("Retry-After", String(decision.retryAfterSeconds));
      return c.json(
        { error: { code: "rate_limited", message: "Too many requests. Wait a minute and try again." } },
        429,
      );
    }
    await next();
  };
  app.use("/api/greetings", limited);
  app.use("/api/gift-ideas", limited);

  app.get("/api/health", (c) => c.json({ status: "ok", writer: deps.writer.mode } satisfies HealthResponse));
  app.route("/api", writerRoutes({ writer: deps.writer }));

  // With WEB_DIST set, the built page is served from the same origin (the Docker image does this).
  // Unknown paths under /api stay JSON 404s; any other unknown path gets index.html, so a reload on
  // /calendar works. Hashed assets can be cached for good; the service worker and the page must not be.
  if (deps.config.webDist) {
    const root = deps.config.webDist;
    app.use("/*", async (c, next) => {
      await next();
      if (c.req.path.startsWith("/api/")) return;
      c.header(
        "Cache-Control",
        c.req.path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
      );
    });
    app.use("/*", serveStatic({ root }));
    app.get("*", (c, next) =>
      c.req.path.startsWith("/api/") ? next() : serveStatic({ root, path: "index.html" })(c, next),
    );
  }

  app.notFound((c) =>
    c.json(
      { error: { code: "not_found", message: "No such endpoint." }, requestId: c.get("requestId") },
      404,
    ),
  );
  app.onError((error, c) => errorResponse(deps.logger, error, c));

  return app;
}
