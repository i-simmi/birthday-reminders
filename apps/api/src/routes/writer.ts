import { GiftRequestSchema, GreetingRequestSchema } from "@birthday/shared";
import { Hono } from "hono";
import type { z } from "zod";
import { AppError } from "../errors.ts";
import type { Writer } from "../writer/service.ts";

async function readBody<S extends z.ZodType>(request: Request, schema: S): Promise<z.output<S>> {
  const body: unknown = await request.json().catch(() => undefined);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.join(".") ?? "";
    throw new AppError(
      400,
      "input_invalid",
      `${where ? `${where}: ` : ""}${issue?.message ?? "invalid body"}`,
    );
  }
  return parsed.data;
}

/** POST /api/greetings and POST /api/gift-ideas. The body is checked here; the writer trusts it. */
export function writerRoutes(deps: { writer: Writer }): Hono {
  const app = new Hono();

  app.post("/greetings", async (c) => {
    const request = await readBody(c.req.raw, GreetingRequestSchema);
    return c.json(await deps.writer.greetings(request, c.req.raw.signal));
  });

  app.post("/gift-ideas", async (c) => {
    const request = await readBody(c.req.raw, GiftRequestSchema);
    return c.json(await deps.writer.giftIdeas(request, c.req.raw.signal));
  });

  return app;
}
