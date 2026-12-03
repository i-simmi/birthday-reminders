import { type Page, test as base, expect } from "@playwright/test";

/**
 * Every test fails on an uncaught error or a console error. That catches a Content-Security-Policy
 * violation too, which the browser reports on the console and nowhere else.
 */
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => {
      // A request that fails because a test switched the network off is the point of that test.
      if (message.type() === "error" && !message.text().includes("ERR_INTERNET_DISCONNECTED")) {
        problems.push(message.text());
      }
    });
    await use(page);
    expect(problems).toEqual([]);
  },
});

export { expect };

export async function loadDemo(page: Page) {
  await page.goto("/people");
  await page.getByRole("button", { name: "Load demo people" }).click();
  await expect(page.getByText("13 people")).toBeVisible();
}

/** A date `days` from now in the browser's calendar, as the form wants it. */
export function dayFromNow(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return {
    day: String(date.getDate()),
    month: date.toLocaleString("en-GB", { month: "long" }),
  };
}
