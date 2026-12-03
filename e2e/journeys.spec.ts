import { readFile } from "node:fs/promises";
import { dayFromNow, expect, loadDemo, test } from "./fixtures.ts";

test("add a person and find them in Upcoming and on the calendar", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your list is empty" })).toBeVisible();

  await page.getByRole("button", { name: "Add your first person" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a person" });
  const birthday = dayFromNow(2);
  await dialog.getByLabel("Name").fill("Asha Verma");
  await dialog.getByLabel("Day", { exact: true }).fill(birthday.day);
  await dialog.getByLabel("Month").selectOption(birthday.month);
  await dialog.getByLabel("Year (optional)").fill("1990");
  await dialog.getByRole("textbox", { name: "Interests" }).fill("chess");
  await dialog.getByRole("textbox", { name: "Interests" }).press("Enter");
  await dialog.getByRole("button", { name: "Add person" }).click();
  await expect(page.getByText("Asha Verma added")).toBeVisible();

  await page.getByRole("link", { name: "Upcoming", exact: true }).click();
  await expect(page).toHaveURL("/upcoming");
  await expect(page.getByRole("heading", { level: 1, name: "Upcoming" })).toBeFocused();
  const nextUp = page.getByRole("region", { name: "Next birthday" });
  await expect(nextUp.getByRole("link", { name: "Asha Verma" })).toBeVisible();
  await expect(nextUp.getByRole("timer")).toContainText("01days");
  await expect(page.getByText("In 2 days")).toBeVisible();

  // The list is still there after a full reload: it is in IndexedDB, not in memory.
  await page.reload();
  await expect(
    page.getByRole("region", { name: "Next birthday" }).getByRole("link", { name: "Asha Verma" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Calendar", exact: true }).click();
  await expect(page.getByRole("button", { name: /1 birthday: Asha Verma/ })).toBeVisible();
});

test("write a greeting with no AI key, edit it and put it on a card", async ({ page }) => {
  await loadDemo(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Write a greeting" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mira Solanki" })).toBeVisible();

  await page.getByRole("radio", { name: "Funny" }).check();
  await page.getByLabel("Language").selectOption("Spanish");
  await page.getByRole("button", { name: "Write greetings" }).click();

  await expect(page.getByText("Templates, not AI")).toBeVisible();
  await expect(page.getByText(/runs without an AI key/)).toBeVisible();
  await expect(page.getByRole("radio", { name: /^Greeting \d$/ })).toHaveCount(3);
  const first = page.getByRole("textbox", { name: "Greeting 1, editable" });
  await expect(first).toHaveValue(/Mira/);
  await expect(first).toHaveAttribute("lang", "es");

  const before = await first.inputValue();
  await page.locator(".variant").first().getByRole("button", { name: "Another one" }).click();
  await expect(first).not.toHaveValue(before);

  await first.fill("¡Feliz cumpleaños, Mira! Nos vemos el viernes.");
  await page.getByRole("link", { name: "Put it on a card" }).click();
  await expect(page).toHaveURL(/\/people\/demo-1\/card$/);
  await expect(page.getByLabel("Message")).toHaveValue("¡Feliz cumpleaños, Mira! Nos vemos el viernes.");
});

test("export a card as a PNG of the right size", async ({ page }) => {
  await loadDemo(page);
  await page.goto("/people/demo-1/card");
  await page.getByRole("radio", { name: "Starry night" }).check();
  await page.getByRole("radio", { name: "Handwritten" }).check();

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("mira-solanki-birthday-card.png");

  const bytes = await readFile(await download.path());
  // PNG signature, then the IHDR chunk with width and height as big-endian integers.
  expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect(bytes.readUInt32BE(16)).toBe(1080);
  expect(bytes.readUInt32BE(20)).toBe(1350);
  expect(bytes.length).toBeGreaterThan(20_000);
});

test("download a calendar file for one person", async ({ page }) => {
  await loadDemo(page);
  await page.goto("/people/demo-leap");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Add to my calendar" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("felix-brandt-birthday.ics");
  const ics = await readFile(await download.path(), "utf8");
  expect(ics).toContain("BEGIN:VCALENDAR\r\n");
  expect(ics).toContain("RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1\r\n");
  expect(ics).toContain("SUMMARY:Felix Brandt's birthday\r\n");
});

test("crop an uploaded photo into the avatar", async ({ page }) => {
  await loadDemo(page);
  await page.getByRole("button", { name: "Edit Hana Sato" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit Hana Sato" });

  // A picture made on the spot: a 300 x 200 gradient, so nothing real is uploaded.
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 300;
    canvas.height = 200;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no 2d context");
    const gradient = context.createLinearGradient(0, 0, 300, 200);
    gradient.addColorStop(0, "#5fd4b0");
    gradient.addColorStop(1, "#6d3fd4");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 300, 200);
    return canvas.toDataURL("image/png").split(",")[1] ?? "";
  });
  await dialog.locator('input[type="file"]').setInputFiles({
    name: "gradient.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });

  await dialog.getByLabel("Zoom").fill("2");
  await dialog.getByLabel("Left to right").press("ArrowRight");
  await dialog.getByRole("button", { name: "Use this photo" }).click();
  await dialog.getByRole("button", { name: "Save changes" }).click();

  const avatar = page.getByRole("article", { name: "Hana Sato" }).locator("img.avatar");
  await expect(avatar).toHaveAttribute("src", /^data:image\/jpeg;base64,/);
  expect(
    await avatar.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight]),
  ).toEqual([256, 256]);
});

test("back up, delete everything and restore", async ({ page }) => {
  await loadDemo(page);
  await page.goto("/settings");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export a backup" }).click();
  const backupPath = await (await downloading).path();

  await page.getByRole("button", { name: "Delete everything" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete everything" }).click();
  await page.goto("/people");
  await expect(page.getByRole("heading", { name: "Your list is empty" })).toBeVisible();

  await page.goto("/settings");
  await page.getByLabel("Restore a backup").setInputFiles(backupPath);
  await page.getByRole("button", { name: "Add to my list" }).click();
  await page.goto("/people");
  await expect(page.getByText("13 people")).toBeVisible();
});

test("the theme survives a reload without a flash of the other theme", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("radio", { name: "Dark" }).check();
  await page.getByRole("radio", { name: "Ocean" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  // On the next load the attributes must be set before the app's script runs, by theme-boot.js.
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      (window as unknown as { themeAtParse: string }).themeAtParse =
        `${document.documentElement.dataset["theme"]}/${document.documentElement.dataset["accent"]}`;
    });
  });
  await page.reload();
  expect(await page.evaluate(() => (window as unknown as { themeAtParse: string }).themeAtParse)).toBe(
    "dark/ocean",
  );
});

test("keyboard: skip link, calendar arrows and a dialog that returns focus", async ({ page }) => {
  await loadDemo(page);
  await page.goto("/calendar");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();

  const selected = page.getByRole("gridcell", { selected: true }).getByRole("button");
  await selected.focus();
  const start = await selected.getAttribute("data-date");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  const moved = await page.locator(":focus").getAttribute("data-date");
  expect(Date.parse(moved ?? "") - Date.parse(start ?? "")).toBe(8 * 86_400_000);

  const add = page.getByRole("button", { name: "Add person" });
  await add.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Add a person" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(add).toBeFocused();
});
