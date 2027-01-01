// Night Detective — one gold next step, and a clue within the first half minute (Supercell quality gate S1/S5/S7).
//   node tests/first-case.mjs [--file other.html | --url https://nightdetective.dawnstudio.app/]
// Fails if broken:
//   (a) home has no gold button, or more than one, or it is not the next open case, or another case's button is as big;
//   (b) solving a case does not move the gold button to the next one, or it stays when all are solved;
//   (c) a new player's first case opens on a suspect without a clue, or the gold question does not give one within four taps;
//   (d) the gold question is still there once a clue is in hand, or shows on the hint-free difficulty.
import path from "node:path";
import { chromium } from "playwright";

const opt = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const file = path.resolve(opt("--file") || new URL("../index.html", import.meta.url).pathname), url = opt("--url") || "http://nightdetective.test/";
let bad = 0;
const check = (name, ok, got) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " — " + JSON.stringify(got)}`); if (!ok) bad++; };
const browser = await chromium.launch();
try {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    const at = `${width}x${height}`, ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route(/cloudflareinsights|posthog|fonts\./, (r) => r.abort());
    await ctx.route("http://nightdetective.test/**", (r) => new URL(r.request().url()).pathname === "/" ? r.fulfill({ path: file, contentType: "text/html" }) : r.fulfill({ status: 404 }));
    const page = await ctx.newPage(), errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(url); await page.waitForFunction(() => window.DawnGlyph && document.querySelector(".playbtn svg"));
    await page.evaluate(() => { const i = document.getElementById("intro"); if (i) i.remove(); });
    const home = () => page.evaluate(() => [...document.querySelectorAll(".playbtn")].map((b) => { const r = b.getBoundingClientRect(); return { gold: b.classList.contains("gold"), area: Math.round(r.width * r.height), h: r.height, seen: r.bottom <= innerHeight }; }));
    let b = await home();
    check(`(a) ${at}: one gold button, on the first case, in view`, b.filter((x) => x.gold).length === 1 && b[0].gold && b[0].seen && b[0].h >= 60, b);
    check(`(a) ${at}: every other case's button is under half its size, still 44px`, b.slice(1).every((x) => x.area < b[0].area / 2 && x.h >= 44), b);
    b = await page.evaluate(() => { S.solvedCount = { [CASES[0].id]: true }; renderHome(); }).then(home);
    check(`(b) ${at}: after the first case the gold button is on the second`, !b[0].gold && b[1].gold, b);
    b = await page.evaluate(() => { for (const c of CASES) S.solvedCount[c.id] = true; renderHome(); }).then(home);
    check(`(b) ${at}: all solved, no gold button`, b.every((x) => !x.gold), b);

    await page.evaluate(() => { S.solvedCount = {}; renderHome(); });
    await page.tap('[data-act="open"][data-i="0"]'); await page.waitForSelector(".qbtn");
    const gold = await page.evaluate(() => [...document.querySelectorAll(".btn.gold")].map((e) => e.dataset.act));
    check(`(c) ${at}: the first case opens with one gold question`, gold.join() === "readq", gold);
    await page.evaluate(() => { const i = S.diff; S.diff = "hell"; renderCase(); window.__hell = document.querySelectorAll(".qbtn.gold").length; S.diff = i; renderCase(); });
    check(`(d) ${at}: no gold question on the hint-free difficulty`, await page.evaluate(() => window.__hell === 0));
    if (gold.length) {
      await page.tap(".qbtn.gold"); await page.tap('#sheet [data-act="ask"]'); await page.waitForTimeout(200);
      check(`(c) ${at}: three taps from home to the first clue`, await page.evaluate(() => Object.keys(S.collected).length === 1));
      check(`(d) ${at}: no gold question once a clue is in hand`, await page.evaluate(() => { renderCase(); return !document.querySelector(".qbtn.gold"); }));
    }
    check(`${at}: no page errors`, !errors.length, errors);
    await ctx.close();
  }
} finally { await browser.close(); }
console.log(bad ? `${bad} FAILED` : "first-case ok"); process.exit(bad ? 1 : 0);
