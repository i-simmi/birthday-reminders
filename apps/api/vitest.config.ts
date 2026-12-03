import { defineConfig } from "vitest/config";

// Tests never open a network connection: the Claude call is replaced by a fake.
export default defineConfig({
  test: { environment: "node", include: ["test/**/*.test.ts"] },
});
