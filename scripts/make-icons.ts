// Renders the PWA icons from the SVG sources in apps/web/public/icons. Run: pnpm icons
// A headless browser does the rasterising, so the repository needs no image library.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const ICONS = join(import.meta.dirname, "..", "apps", "web", "public", "icons");

const OUTPUTS = [
  { source: "icon.svg", file: "icon-192.png", size: 192 },
  { source: "icon.svg", file: "icon-512.png", size: 512 },
  { source: "icon.svg", file: "apple-touch-icon.png", size: 180 },
  // Maskable icons are cropped to a circle or a squircle by the launcher, so the drawing stays in the middle 80%.
  { source: "maskable.svg", file: "maskable-512.png", size: 512 },
  // Android shows only the alpha channel of a badge, so this one is white on transparent.
  { source: "badge.svg", file: "badge-96.png", size: 96 },
];

const browser = await chromium.launch();
try {
  for (const { source, file, size } of OUTPUTS) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    const svg = await readFile(join(ICONS, source), "utf8");
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
    );
    await page.screenshot({ path: join(ICONS, file), omitBackground: true });
    await page.close();
    process.stdout.write(`wrote ${file}\n`);
  }
} finally {
  await browser.close();
}
