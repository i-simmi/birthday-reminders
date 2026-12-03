import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";

/*
 * Second build step: bundles the service worker to dist/sw.js after the page has been built, and
 * hands it the list of files to keep for offline use. Run by `pnpm build` (see package.json).
 */

const DIST = "dist";

function builtFiles(folder = ""): string[] {
  return readdirSync(join(DIST, folder), { withFileTypes: true }).flatMap((entry) => {
    const path = folder ? `${folder}/${entry.name}` : entry.name;
    return entry.isDirectory() ? builtFiles(path) : [path];
  });
}

// Fonts ship in several script subsets and two formats. The shell needs the Latin WOFF2 files; the
// rest are fetched on demand if a name ever needs them.
const wanted = (file: string) =>
  file !== "sw.js" &&
  !file.endsWith(".woff") &&
  (!file.endsWith(".woff2") || /-latin-(wght|\d+)-normal/.test(file));

const precache = builtFiles().filter(wanted).sort();
const build = createHash("sha256");
for (const file of precache) build.update(file).update(readFileSync(join(DIST, file)));

export default defineConfig({
  publicDir: false,
  define: {
    __PRECACHE__: JSON.stringify(precache.map((file) => `/${file}`)),
    __BUILD__: JSON.stringify(build.digest("hex").slice(0, 12)),
  },
  build: {
    outDir: DIST,
    emptyOutDir: false,
    lib: { entry: "src/sw/sw.ts", formats: ["iife"], name: "sw", fileName: () => "sw.js" },
  },
});
