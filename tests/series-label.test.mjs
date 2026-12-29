// Series label gate (Hector 2026-11-30 系列總名定案, ab2e338): the JadeFall series name comes first, the game name after,
// in the page title, og/twitter title, manifest name/description and both READMEs.
// Pure fs checks, no deps: node tests/series-label.test.mjs [site root, default: this repo]
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), ".."));
const LABEL = "JadeFall 系列 — 夜案 Night Detective";
let fails = 0;
const ok = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); if (!cond) fails++; };
const read = (f) => readFileSync(join(root, f), "utf8");
const only = (list, want, what) => ok(list.length === 1 && list[0] === want, `${what} is "${want}", once (got ${JSON.stringify(list)})`);

const html = read("index.html").replace(/<!--[\s\S]*?-->/g, "");
only([...html.matchAll(/<title>([^<]*)<\/title>/g)].map((m) => m[1].trim()), LABEL, "index.html <title>");
const attr = (tag, name) => (tag.match(new RegExp(`\\s${name}\\s*=\\s*(["'])(.*?)\\1`, "i")) || [])[2];
const metas = html.match(/<meta\s[^>]*>/gi) || [];
for (const key of ["og:title", "twitter:title"])
  only(metas.filter((t) => (attr(t, "property") || attr(t, "name")) === key).map((t) => attr(t, "content")), LABEL, `index.html ${key}`);
// A title set by script would replace the one above in the tab; none does today.
ok(!/document\.title\s*=(?!=)/.test(html), "index.html does not replace the title at run time");

const manifest = JSON.parse(read("manifest.webmanifest"));
only([manifest.name], LABEL, "manifest name");
ok(/^JadeFall 系列/.test(manifest.description || ""), `manifest description starts with "JadeFall 系列" (got ${JSON.stringify(manifest.description)})`);

for (const f of ["README.md", "README.en.md"]) {
  const line = read(f).split("\n").find((l) => l.includes("Night Detective") && !l.startsWith("#")) || "";
  ok(line.startsWith("**JadeFall series") && line.includes("`" + LABEL + "`"), `${f} introduces the game by its series, with the label \`${LABEL}\``);
}
if (fails) { console.error(`series label gate: ${fails} failure(s)`); process.exit(1); }
console.log("series label gate: all checks passed");
