// The whole suite. Every file runs even after a red one; the arguments go to every browser test, so
//   npm test -- --url https://nightdetective.dawnstudio.app/
// tests the live site with all of them (npm itself hands them only to the last command of a chain).
// The file checks read this folder's own files and take no arguments. Exit 1 when any file is red.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FILES = ["indexing.test.mjs", "favicon.test.mjs", "series-label.test.mjs", "publish.test.mjs"];
const BROWSER = ["game-core.mjs", "not-found.mjs", "focus-lock.mjs", "icon-law.mjs", "one-button.mjs", "screen-first.mjs"];
const here = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), red = [];
for (const f of [...FILES, ...BROWSER]) {
  const a = BROWSER.includes(f) ? args : [];
  console.log(`\n== ${[f, ...a].join(" ")}`);
  if (spawnSync(process.execPath, [path.join(here, f), ...a], { stdio: "inherit" }).status !== 0) red.push(f);
}
console.log(red.length ? `\nsuite FAILED: ${red.join(", ")}` : `\nsuite ok: ${FILES.length + BROWSER.length} files`);
process.exit(red.length ? 1 : 0);
