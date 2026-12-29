// Publish gate: which paths the site answers, and that every file a page points at is one of them.
// Fails if broken: a repo-only path (README, tests/, functions/, .planning/ ...) stops answering 404, a site file stops
// being served, the 404 page loses noindex or its way home, or a page links a file that is missing or not published.
// CI's dawn-publish check needs the network and a push; this one needs neither: node publish.test.mjs
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let fails = 0;
const ok = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); if (!cond) fails++; };
const read = (f) => readFileSync(join(root, f), "utf8");
const HOST = "https://nightdetective.dawnstudio.app";

// Cloudflare bundles the two JSON imports; plain node does not, so they are put in place before loading.
let src = read("functions/_middleware.js"), put = 0;
src = src.replace(/^import (\w+) from '\.\.\/([\w.-]+\.json)';$/gm, (_, name, file) => { put++; return `const ${name} = ${read(file)};`; });
ok(put === 2 && !/^import /m.test(src), "the publish function reads _routes.json and dawn-publish.json");
const { onRequest, isPublic } = await import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));

const ask = async (path, method = "GET") => {
  let asked = null;
  const res = await onRequest({
    request: new Request(HOST + path, { method }), next: async () => new Response("site file", { status: 200 }),
    env: { ASSETS: { fetch: async (u) => { asked = new URL(u).pathname; return new Response("the 404 page"); } } },
  });
  return { status: res.status, body: await res.text(), asked, headers: res.headers };
};

const served = [];
for (const p of ["/README.md", "/README.en.md", "/dawn-publish.json", "/_routes.json", "/functions/_middleware.js", "/tests/package.json", "/tests/focus-lock.mjs",
  "/.planning/rulings.md", "/.git/config", "/.github/workflows/dawn-publish.yml", "/no-such-page", "/logo.png.bak"]) {
  const r = await ask(p); if (r.status !== 404 || r.body !== "the 404 page" || r.asked !== "/404") served.push(`${p} ${r.status}`);
}
ok(!served.length, `repo-only and unknown paths answer 404 with the site's own page (${served.join(", ") || "12 tried"})`);
const refused = [];
for (const p of ["/", "/index.html", "/404.html", "/og.png", "/manifest.webmanifest", "/sitemap.xml", "/?utm_source=x"]) { const r = await ask(p); if (r.status !== 200) refused.push(`${p} ${r.status}`); }
ok(!refused.length, `site paths, and the spellings Pages redirects, pass through (${refused.join(", ") || "7 tried"})`);
const miss = await ask("/README.md", "HEAD");
ok(miss.status === 404 && miss.body === "", "HEAD on a repo-only path: 404, no body");
ok((await ask("/README.md")).headers.get("cache-control") === "no-store", "a 404 is never cached");
const repoOnly = readdirSync(root).filter((f) => !f.startsWith(".git") && isPublic("/" + f) && /^(README|functions|tests|dawn-publish|_routes|\.)/.test(f));
ok(!repoOnly.length, `no repo-only file at the top level is on the allowlist (${repoOnly.join(", ") || "none"})`);

// every same-origin file the pages point at
const pages = { "index.html": read("index.html"), "404.html": read("404.html") };
const refs = new Set(JSON.parse(read("manifest.webmanifest")).icons.map((i) => i.src));
for (const html of Object.values(pages)) for (const m of html.matchAll(/\s(?:href|src|content)=["']([^"']+)["']/g)) {
  const u = m[1].startsWith(HOST) ? m[1].slice(HOST.length) : m[1];
  if (/^\/(?!\/)/.test(u)) refs.add(u.split(/[?#]/)[0]);
}
const broken = [...refs].filter((r) => !existsSync(join(root, r === "/" ? "index.html" : r)) || !isPublic(r));
ok(refs.size >= 8 && !broken.length, `all ${refs.size} linked site files exist and are published (${broken.join(", ") || "none broken"})`);

const png = readFileSync(join(root, "og.png")), meta = (p) => +(pages["index.html"].match(new RegExp(`property="${p}" content="(\\d+)"`)) || [])[1];
ok(png.readUInt32BE(16) === meta("og:image:width") && png.readUInt32BE(20) === meta("og:image:height"), `og.png is the size the page declares (${png.readUInt32BE(16)}x${png.readUInt32BE(20)})`);
ok(/<meta name="robots" content="noindex">/.test(pages["404.html"]), "the 404 page is noindex");
ok(!/<meta[^>]+noindex/i.test(pages["index.html"]), "the game page is not noindex");
ok(/<a href="\/">/.test(pages["404.html"]), "the 404 page links home without its script");
if (fails) { console.error(`publish gate: ${fails} failure(s)`); process.exit(1); }
console.log("publish gate: all checks passed");
