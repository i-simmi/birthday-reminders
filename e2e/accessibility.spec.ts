import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, loadDemo, test } from "./fixtures.ts";

// axe-core runs in the real browser, so it sees computed colours, focus order and ARIA as they are.
// It checks the WCAG 2.1 A and AA rules it can automate; it is a floor, not proof of accessibility.
async function expectNoViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.map((violation) => ({
    rule: violation.id,
    where: violation.nodes.map((node) => node.target.join(" ")).slice(0, 5),
  }));
  expect(summary).toEqual([]);
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    test.use({ colorScheme: theme, reducedMotion: "reduce" });

    test("the main views pass the automated WCAG AA checks", async ({ page }) => {
      await loadDemo(page);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      for (const path of ["/", "/upcoming", "/calendar", "/people", "/settings"]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expectNoViolations(page);
      }
    });

    test("a person's page, with greetings, gifts and the card, passes too", async ({ page }) => {
      await loadDemo(page);
      await page.goto("/people/demo-1");
      await page.getByRole("button", { name: "Write greetings" }).click();
      await expect(page.getByText("Templates, not AI")).toBeVisible();
      await expectNoViolations(page);

      await page.getByRole("tab", { name: "Gift ideas" }).click();
      await page.getByRole("button", { name: "Suggest gifts" }).click();
      await expect(page.getByText(/^Price range:/).first()).toBeVisible();
      await expectNoViolations(page);

      await page.getByRole("tab", { name: "Card" }).click();
      await expect(page.getByRole("img", { name: /^Card preview/ })).toBeVisible();
      await expectNoViolations(page);
    });

    test("the add dialog and every accent colour pass", async ({ page }) => {
      await loadDemo(page);
      await page.getByRole("button", { name: "Add person" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Add person" }).click();
      await expect(page.getByText("Enter a name.")).toBeVisible();
      await expectNoViolations(page);
      await page.keyboard.press("Escape");

      await page.goto("/settings");
      for (const accent of ["Tangerine", "Gold", "Emerald", "Ocean", "Violet"]) {
        await page.getByRole("radio", { name: accent }).check();
        await expect(page.locator("html")).toHaveAttribute("data-accent", accent.toLowerCase());
        await expectNoViolations(page);
      }
    });
  });
}

test("with reduced motion there is no confetti canvas and the card preview is still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await loadDemo(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /turns 30 today/ })).toBeVisible();
  await expect(page.locator("canvas.confetti")).toHaveCount(0);

  await page.goto("/people/demo-1/card");
  const canvas = page.getByRole("img", { name: /^Card preview/ });
  await expect(canvas).toBeVisible();
  const frame = () => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
  await page.waitForTimeout(300);
  const first = await frame();
  await page.waitForTimeout(400);
  expect(await frame()).toBe(first);
});

test("with motion allowed the confetti runs and the card preview moves", async ({ page }) => {
  await loadDemo(page);
  await page.goto("/");
  await expect(page.locator("canvas.confetti")).toHaveCount(1);

  await page.goto("/people/demo-1/card");
  const canvas = page.getByRole("img", { name: /^Card preview/ });
  const frame = () => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL().slice(-200));
  await page.waitForTimeout(300);
  const first = await frame();
  await page.waitForTimeout(400);
  expect(await frame()).not.toBe(first);
});
