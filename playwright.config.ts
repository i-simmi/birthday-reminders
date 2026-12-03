import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const PORT = 8799;

// The suite runs against the real thing: the API serving the built web app, with no key, so the
// writer is the offline one. Build first: pnpm build.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env["CI"]),
  retries: process.env["CI"] ? 1 : 0,
  reporter: process.env["CI"] ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    // The full Chromium build, not the headless shell: the shell always reports notifications as denied.
    { name: "chromium", use: { ...devices["Desktop Chrome"], channel: "chromium" } },
  ],
  webServer: {
    command: "node src/server.ts",
    cwd: "apps/api",
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !process.env["CI"],
    env: {
      PORT: String(PORT),
      ANTHROPIC_API_KEY: "",
      WEB_DIST: join(import.meta.dirname, "apps", "web", "dist"),
      LOG_LEVEL: "warn",
      RATE_LIMIT_PER_MINUTE: "1000",
    },
  },
});
