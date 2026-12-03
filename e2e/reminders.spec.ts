import { expect, loadDemo, test } from "./fixtures.ts";

test.use({ permissions: ["notifications"] });

const workerReady = (page: import("@playwright/test").Page) =>
  page.waitForFunction(() => navigator.serviceWorker.controller !== null);

test("turning on reminders shows today's birthday through the service worker, once", async ({ page }) => {
  await loadDemo(page);
  await workerReady(page);
  await page.goto("/settings");
  await expect(page.getByText(/a website has no way to set an alarm/)).toBeVisible();
  await page.getByRole("button", { name: "Turn on reminders" }).click();
  await expect(page.getByText(/^Reminders are on\./)).toBeVisible();

  const titles = () =>
    page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return (await registration.getNotifications()).map((notification) => notification.title);
    });
  await expect.poll(titles).toEqual(["Mira Solanki's birthday is today"]);

  // Close it, reload, and it must not come back: it is recorded as sent.
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    for (const notification of await registration.getNotifications()) notification.close();
  });
  await page.reload();
  await expect(page.getByText(/^Reminders are on\./)).toBeVisible();
  await page.waitForTimeout(500);
  expect(await titles()).toEqual([]);
});

test("the app opens and writes a greeting with the network off", async ({ page, context }) => {
  await loadDemo(page);
  await workerReady(page);
  await context.setOffline(true);

  await page.goto("/upcoming");
  await expect(page.getByRole("heading", { level: 1, name: "Upcoming" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Next birthday" })).toBeVisible();

  await page.goto("/people/demo-1");
  await page.getByRole("button", { name: "Write greetings" }).click();
  await expect(page.getByText(/made on this device/)).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Greeting 1, editable" })).toHaveValue(/Mira/);
});

test("the web app manifest and its icons are served", async ({ request }) => {
  const manifest = (await (await request.get("/manifest.webmanifest")).json()) as {
    display: string;
    icons: { src: string }[];
  };
  expect(manifest.display).toBe("standalone");
  for (const icon of manifest.icons) {
    const response = await request.get(icon.src);
    expect(response.status(), icon.src).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/png");
  }
  const worker = await request.get("/sw.js");
  expect(worker.headers()["cache-control"]).toBe("no-cache");
});
