import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GiftResponseSchema, GreetingResponseSchema } from "@birthday/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { createRateLimiter, createSpendCap } from "../src/limits.ts";
import { createClaudeWriter } from "../src/writer/claude.ts";
import { createClaudeBackedWriter, createTemplateWriter, type Writer } from "../src/writer/service.ts";
import { fakeModel, giftBody, greetingBody, silentLogger } from "./helpers.ts";

function buildApp(
  options: { writer?: Writer; rateLimit?: number; maxBodyBytes?: number; webDist?: string } = {},
) {
  return createApp({
    config: {
      corsOrigins: ["http://localhost:5173"],
      trustProxy: true,
      maxBodyBytes: options.maxBodyBytes ?? 8192,
      webDist: options.webDist,
    },
    logger: silentLogger,
    writer: options.writer ?? createTemplateWriter(),
    limiter: createRateLimiter({ limitPerMinute: options.rateLimit ?? 100 }),
  });
}

const post = (
  app: ReturnType<typeof buildApp>,
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
) =>
  app.request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

describe("POST /api/greetings", () => {
  it("returns three template greetings with no key", async () => {
    const response = await post(buildApp(), "/api/greetings", greetingBody);
    expect(response.status).toBe(200);
    const body = GreetingResponseSchema.parse(await response.json());
    expect(body).toMatchObject({ source: "templates", fallbackReason: null, usage: null });
    expect(body.variants).toHaveLength(3);
  });

  it("returns the model's greetings and the cost with a key", async () => {
    const writer = createClaudeBackedWriter({
      claude: createClaudeWriter(fakeModel().call),
      model: "claude-haiku-5-5",
      spendCap: createSpendCap({ capUsd: 1 }),
      logger: silentLogger,
    });
    const body = GreetingResponseSchema.parse(
      await (await post(buildApp({ writer }), "/api/greetings", greetingBody)).json(),
    );
    expect(body.source).toBe("claude");
    expect(body.usage).toEqual({ inputTokens: 600, outputTokens: 200, costUsd: 0.00016 });
  });

  it.each([
    { name: "a body that is not JSON", body: "{nope", message: /invalid/i },
    { name: "a missing name", body: { ...greetingBody, name: undefined }, message: /^name: / },
    { name: "a blank name", body: { ...greetingBody, name: "   " }, message: /^name: / },
    {
      name: "a name over 60 characters",
      body: { ...greetingBody, name: "x".repeat(61) },
      message: /^name: /,
    },
    { name: "an unknown tone", body: { ...greetingBody, tone: "sarcastic" }, message: /^tone: / },
    { name: "an unknown language", body: { ...greetingBody, language: "de" }, message: /^language: / },
    {
      name: "nine interests",
      body: { ...greetingBody, interests: Array(9).fill("x") },
      message: /^interests: /,
    },
    {
      name: "an interest over 30 characters",
      body: { ...greetingBody, interests: ["x".repeat(31)] },
      message: /^interests\.0: /,
    },
    { name: "an impossible age", body: { ...greetingBody, turning: 400 }, message: /^turning: / },
    { name: "a count of two", body: { ...greetingBody, count: 2 }, message: /^count: / },
    { name: "an extra field", body: { ...greetingBody, notes: "private" }, message: /notes/ },
  ])("answers 400 for $name", async ({ body, message }) => {
    const response = await post(buildApp(), "/api/greetings", body);
    expect(response.status).toBe(400);
    const json = (await response.json()) as { error: { code: string; message: string }; requestId: string };
    expect(json.error.code).toBe("input_invalid");
    expect(json.error.message).toMatch(message);
    expect(json.requestId).toBe(response.headers.get("x-request-id"));
  });

  it("answers 413 for a body over the size limit", async () => {
    const response = await post(buildApp({ maxBodyBytes: 512 }), "/api/greetings", {
      ...greetingBody,
      avoid: ["x".repeat(600)],
    });
    expect(response.status).toBe(413);
  });

  it("answers 429 with Retry-After once one address passes the rate limit", async () => {
    const app = buildApp({ rateLimit: 2 });
    const from = (ip: string) => post(app, "/api/greetings", greetingBody, { "x-forwarded-for": ip });
    expect((await from("10.0.0.1")).status).toBe(200);
    expect((await from("10.0.0.1")).status).toBe(200);
    const blocked = await from("10.0.0.1");
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await from("10.0.0.2")).status).toBe(200);
  });

  it("answers 429 with a plain message when the daily budget is spent", async () => {
    const spendCap = createSpendCap({ capUsd: 0.0001 });
    const writer = createClaudeBackedWriter({
      claude: createClaudeWriter(fakeModel().call),
      model: "claude-haiku-5-5",
      spendCap,
      logger: silentLogger,
    });
    const app = buildApp({ writer });
    expect((await post(app, "/api/greetings", greetingBody)).status).toBe(200);
    const response = await post(app, "/api/greetings", greetingBody);
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({ error: { code: "spend_cap_reached" } });
  });

  it("hides the details of an unexpected error", async () => {
    const writer: Writer = {
      mode: "claude",
      greetings: () => Promise.reject(new Error("secret stack detail")),
      giftIdeas: () => Promise.reject(new Error("secret stack detail")),
    };
    const response = await post(buildApp({ writer }), "/api/greetings", greetingBody);
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).toContain("internal_error");
    expect(text).not.toContain("secret");
  });
});

describe("POST /api/gift-ideas", () => {
  it("returns rule-based ideas in the requested price range", async () => {
    const response = await post(buildApp(), "/api/gift-ideas", giftBody);
    expect(response.status).toBe(200);
    const body = GiftResponseSchema.parse(await response.json());
    expect(body.source).toBe("templates");
    expect(body.ideas.every((idea) => idea.priceRange === "medium")).toBe(true);
  });

  it("answers 400 for an unknown budget", async () => {
    const response = await post(buildApp(), "/api/gift-ideas", { ...giftBody, budget: "500 dollars" });
    expect(response.status).toBe(400);
  });
});

describe("the rest of the app", () => {
  it("reports which writer is running", async () => {
    const response = await buildApp().request("/api/health");
    expect(await response.json()).toEqual({ status: "ok", writer: "templates" });
  });

  it("sets security headers and a request id on every response", async () => {
    const response = await buildApp().request("/api/health", {
      headers: { "x-request-id": "abc12345-from-client" },
    });
    expect(response.headers.get("x-request-id")).toBe("abc12345-from-client");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-security-policy")).toContain("script-src 'self'");
    expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });

  it("allows only the listed origins", async () => {
    const app = buildApp();
    const allowed = await app.request("/api/health", { headers: { Origin: "http://localhost:5173" } });
    expect(allowed.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
    const other = await app.request("/api/health", { headers: { Origin: "https://evil.example" } });
    expect(other.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("answers unknown API paths with a JSON 404", async () => {
    const response = await buildApp().request("/api/nope");
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: "not_found" } });
  });
});

describe("serving the built web app", () => {
  let dist: string;
  beforeAll(() => {
    dist = mkdtempSync(join(tmpdir(), "birthday-web-"));
    mkdirSync(join(dist, "assets"));
    writeFileSync(join(dist, "index.html"), "<!doctype html><title>Birthday Reminders</title>");
    writeFileSync(join(dist, "sw.js"), "// worker");
    writeFileSync(join(dist, "assets", "app-abc123.js"), "console.log(1)");
  });
  afterAll(() => {
    rmSync(dist, { recursive: true, force: true });
  });

  it("serves index.html for the page's own routes, so a reload on /calendar works", async () => {
    const app = buildApp({ webDist: dist });
    for (const path of ["/", "/calendar", "/people/abc"]) {
      const response = await app.request(path);
      expect(response.status).toBe(200);
      expect(await response.text()).toContain("Birthday Reminders");
      expect(response.headers.get("cache-control")).toBe("no-cache");
    }
  });

  it("caches hashed assets for good but never the service worker", async () => {
    const app = buildApp({ webDist: dist });
    expect((await app.request("/assets/app-abc123.js")).headers.get("cache-control")).toContain("immutable");
    expect((await app.request("/sw.js")).headers.get("cache-control")).toBe("no-cache");
  });

  it("keeps unknown API paths as JSON 404s", async () => {
    const response = await buildApp({ webDist: dist }).request("/api/nope");
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toContain("application/json");
  });
});
