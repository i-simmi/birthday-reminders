// Takes the README screenshots from the built app. Run: pnpm build && pnpm screenshots
// It starts the API with no key (so the writer is the template one), loads the demo people, who are
// invented and have initials for avatars, and saves WebP files under docs/screenshots.
import { type ChildProcess, spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { type Browser, type Page, chromium } from "@playwright/test";

const ROOT = join(import.meta.dirname, "..");
const OUT = join(ROOT, "docs", "screenshots");
const PORT = 8798;
const BASE = `http://localhost:${PORT}`;

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

function startServer(): ChildProcess {
  return spawn(process.execPath, ["src/server.ts"], {
    cwd: join(ROOT, "apps", "api"),
    env: {
      ...process.env,
      ANTHROPIC_API_KEY: "",
      PORT: String(PORT),
      WEB_DIST: join(ROOT, "apps", "web", "dist"),
      LOG_LEVEL: "warn",
      RATE_LIMIT_PER_MINUTE: "1000",
    },
    stdio: "inherit",
  });
}

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt++) {
    const up = await fetch(`${BASE}/api/health`).then(
      (response) => response.ok,
      () => false,
    );
    if (up) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("the server did not start; run pnpm build first");
}

/** Playwright writes PNG or JPEG only, so a blank page re-encodes each shot as WebP, about a fifth of the size. */
async function saveWebp(converter: Page, png: Buffer, name: string) {
  const base64 = await converter.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext("2d")?.drawImage(image, 0, 0);
    return canvas.toDataURL("image/webp", 0.9).split(",")[1] ?? "";
  }, png.toString("base64"));
  await writeFile(join(OUT, `${name}.webp`), Buffer.from(base64, "base64"));
  process.stdout.write(`wrote ${name}.webp\n`);
}

async function openApp(browser: Browser, viewport: typeof DESKTOP, theme: "light" | "dark", scale = 1) {
  const context = await browser.newContext({
    viewport,
    colorScheme: theme,
    deviceScaleFactor: scale,
    permissions: ["notifications"],
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/people`);
  await page.getByRole("button", { name: "Load demo people" }).click();
  await page.getByText("13 people").waitFor();
  return page;
}

/** Lets fonts, the page transition and entry animations finish. */
const settle = (page: Page, ms = 700) => page.waitForTimeout(ms);

async function writeGreetings(page: Page) {
  await page.goto(`${BASE}/people/demo-1`);
  await page.getByRole("radio", { name: "Poetic" }).check();
  await page.getByRole("button", { name: "Write greetings" }).click();
  await page.getByText("Templates, not AI").waitFor();
  await page.getByRole("tab", { name: "Greeting" }).scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    document.querySelector('[role="tablist"]')?.scrollIntoView({ block: "start" });
  });
}

const server = startServer();
// The full Chromium build: the headless shell reports notifications as blocked, which would put the
// wrong message in the reminders screenshot.
const browser = await chromium.launch({ channel: "chromium" });
try {
  await waitForServer();
  await mkdir(OUT, { recursive: true });
  const converter = await browser.newPage();
  const shot = async (page: Page, name: string) => saveWebp(converter, await page.screenshot(), name);

  for (const theme of ["light", "dark"] as const) {
    const page = await openApp(browser, DESKTOP, theme);

    // The confetti is caught on its way down, once it has cleared the headline.
    await page.goto(`${BASE}/`);
    await page.getByRole("heading", { name: /turns 30 today/ }).waitFor();
    await settle(page, 1200);
    await shot(page, `today-${theme}`);

    await writeGreetings(page);
    await settle(page);
    await shot(page, `greeting-${theme}`);

    if (theme === "dark") {
      await page.goto(`${BASE}/calendar`);
      await settle(page);
      await shot(page, "calendar-dark");
      await page.context().close();
      continue;
    }

    for (const view of ["upcoming", "calendar", "people", "settings"]) {
      await page.goto(`${BASE}/${view}`);
      await settle(page);
      await shot(page, `${view}-light`);
    }

    await page.goto(`${BASE}/settings`);
    await page.getByRole("heading", { name: "Reminders", exact: true }).evaluate((heading) => {
      heading.closest("section")?.scrollIntoView({ block: "start" });
    });
    await settle(page, 300);
    await shot(page, "reminders-light");

    await page.goto(`${BASE}/people/demo-1/gifts`);
    await page.getByRole("button", { name: "Suggest gifts" }).click();
    await page.getByText("Templates, not AI").waitFor();
    await page.evaluate(() => {
      document.querySelector('[role="tablist"]')?.scrollIntoView({ block: "start" });
    });
    await settle(page);
    await shot(page, "gifts-light");

    // The card uses the greeting picked on the Greeting tab, so both steps happen in one visit.
    await writeGreetings(page);
    await page.getByRole("link", { name: "Put it on a card" }).click();
    await page.getByRole("radio", { name: "Balloons" }).check();
    await page.getByRole("radio", { name: "Ocean" }).check();
    await page.getByRole("radio", { name: "Handwritten" }).check();
    await page.evaluate(() => {
      document.querySelector('[role="tablist"]')?.scrollIntoView({ block: "start" });
    });
    await settle(page);
    await shot(page, "card-light");
    await page.context().close();
  }

  // Twice the pixels, so the narrow phone shots stay sharp in the README.
  const phone = await openApp(browser, PHONE, "light", 2);
  await phone.goto(`${BASE}/`);
  await phone.getByRole("heading", { name: /turns 30 today/ }).waitFor();
  // A fresh burst from the button gives a known start, so the shot lands after it clears the card.
  await settle(phone, 2600);
  await phone.getByRole("button", { name: "Celebrate again" }).click();
  await settle(phone, 1500);
  await shot(phone, "today-phone");
  await phone.goto(`${BASE}/upcoming`);
  await settle(phone);
  await shot(phone, "upcoming-phone");
} finally {
  await browser.close();
  server.kill();
}
