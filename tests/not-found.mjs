// The 404 page, opened in a browser on a phone 320 px wide.
// Fails if broken: without the shared script the plain page still shows and leads home; with it the page is drawn for this
// game, in English and in 繁中, and leads home; either way nothing is wider than the screen.
// The shared script comes from dawnstudio.app; every other outside request is refused, so no analytics event is sent.
// Usage: node not-found.mjs [--url https://nightdetective.dawnstudio.app/]   (live: also that an unknown path answers 404)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), at = process.argv.indexOf("--url");
let base = at > 0 ? process.argv[at + 1] : null, server = null;
if (!base) {
  server = http.createServer((req, res) => { const home = req.url === "/"; res.writeHead(home ? 200 : 404, { "content-type": "text/html; charset=utf-8" }); res.end(home ? "<title>home</title>" : fs.readFileSync(path.join(root, "404.html"))); });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}/`;
}
const LIB = "https://dawnstudio.app/lib/dawn-404/v1/dawn-404.js", host = new URL(base).hostname, fails = [];
const check = (name, ok, detail = "") => { if (!ok) fails.push(name); console.log(`${ok ? "ok  " : "FAIL"} ${name}${!ok && detail ? " — " + detail : ""}`); };
const browser = await chromium.launch();
for (const [what, lib, locale] of [["without the shared script", false, "en-US"], ["with it, English phone", true, "en-US"], ["with it, 繁中 phone", true, "zh-HK"]]) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, locale }), errors = [];
  try {
    await ctx.route((u) => u.hostname !== host, (r) => (lib && r.request().url() === LIB ? r.continue() : r.abort()));
    const page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(String(e)));
    const res = await page.goto(new URL("/no-such-page-test/deep", base).href);
    check(`${what}: an unknown path answers 404`, res.status() === 404, String(res.status()));
    const v = await page.evaluate(() => ({ title: document.title, h1: document.querySelector("h1").textContent, drawn: !!document.querySelector(".lang-switch"), lang: document.documentElement.lang, wide: document.documentElement.scrollWidth, home: document.querySelector('#dawn-404 a[href="/"]')?.textContent }));
    const zh = locale === "zh-HK";
    check(`${what}: the right page, in the right language`, v.drawn === lib && /Night Detective/.test(v.title) && /Night Detective/.test(v.home || "") && (zh ? v.lang === "zh-Hant" && /找不到/.test(v.h1) : /not here/.test(v.h1)), JSON.stringify(v));
    check(`${what}: fits 320 px`, v.wide <= 320, `${v.wide} px`);
    if (lib && !zh) { await page.click('[data-lang="zh"]'); check(`${what}: 繁中 is one tap away`, /找不到/.test(await page.textContent("h1"))); }
    await Promise.all([page.waitForURL(base), page.click('#dawn-404 a[href="/"]')]);
    check(`${what}: the button leads home`, new URL(page.url()).pathname === "/");
    check(`${what}: no page errors`, !errors.length, errors.join(" | "));
  } catch (e) { check(`${what}: ran to the end`, false, String(e).slice(0, 400)); }
  await ctx.close();
}
await browser.close(); if (server) server.close();
console.log(fails.length ? `\nnot-found FAILED: ${fails.length} check(s)` : "\nnot-found ok");
process.exit(fails.length ? 1 : 0);
