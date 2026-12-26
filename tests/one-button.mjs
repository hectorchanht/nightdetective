// Night Detective — ONE BUTTON SOURCE (conv-676): a button's look comes from .btn + a look (.ghost .red .line .night …);
// the class of a single button (.qbtn, .spot, .stage …) only sizes and places it.
// Fails if broken, on every surface at 320x640, light and dark:
//   (a) every button wears .btn, or is one of the named parts that are not plain buttons (PARTS)
//   (b) no rule outside the .btn block paints a .btn (background, border colour, shadow)
//   (c) every enabled button shows that it is one: a border or fill that differs from what is behind it (>= 1.2:1), or a sign
// Usage: node one-button.mjs [--file other.html | --url https://nightdetective.dawnstudio.app/] [--shots dir]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const shots = opt("--shots"); if (shots) fs.mkdirSync(shots, { recursive: true });
let url = opt("--url"), server = null;
if (!url) {
  const file = path.resolve(opt("--file") || path.join(root, "index.html"));
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname), f = p === "/" ? file : path.join(root, p);
    if (!f.startsWith(root) && f !== file || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${server.address().port}/`;
}
const SURFACES = {
  home: () => { S.solvedCount = {}; S.caseResults = {}; S.screen = ""; renderHome(); },
  ask: () => { resetCase(0, true); S.asked = { "0:bakeneko:0": true }; renderCase(); },
  scene: () => { resetCase(0, true); S.tab = "scene"; S.examined = { "0:seat": true }; S.collected = { "seat-scratches": true }; renderCase(); },
  board: () => { resetCase(0, true); S.tab = "board"; Object.keys(cur().clues).forEach((k) => { S.collected[k] = true; S.pins[k] = "bakeneko"; }); S.pickClue = "bell-sound"; renderCase(); },
  accuse: () => { resetCase(0, true); S.tab = "accuse"; Object.keys(cur().clues).forEach((k) => { S.collected[k] = true; }); S.accuseWho = "tengu"; S.accuseClue = "gold-dust"; renderCase(); },
  verdict: () => { S.diff = "normal"; resetCase(0, true); S.accuseWho = cur().culprit; S.accuseClue = cur().decisive; judge(); S.ceremonyDone = false; renderVerdict(); },
  sheet: () => { resetCase(0, true); S.tab = "ask"; renderCase(); document.querySelector('[data-act="readq"]').click(); },
};
const judgeButtons = () => {
  // not plain buttons: tabs, suspect and language pickers, clue chips, the guide banner, a case's art, the shared libs' own controls (the redeem box shows when the settings lib did not load)
  const PARTS = ".tabbar button,.strip button,.langrow button,.chipbtn,.pinchip,.guide,.caseart,.dawn-lock-toggle,[class*=dgs-],[class*=dawn-],[class*=dawn-] button";
  const c2 = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (c) => { c2.clearRect(0, 0, 1, 1); c2.fillStyle = c; c2.fillRect(0, 0, 1, 1); const d = c2.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3]));
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const behind = (e) => { const st = []; for (let p = e; p; p = p.parentElement) { const c = rgba(getComputedStyle(p).backgroundColor); st.push(c); if (c[3] > 0.99) break; } return st.reverse().reduce((b, c) => over(c, b), [255, 255, 255]); };
  const rules = []; const walk = (list) => { for (const r of list) { if (r.selectorText) rules.push(r); else if (r.cssRules) walk(r.cssRules); } };
  for (const s of document.styleSheets) { try { walk(s.cssRules); } catch { /* another origin's sheet */ } }
  const paints = rules.filter((r) => /(^|;)\s*(background(-color|-image)?|border(-(top|right|bottom|left))?(-color)?|box-shadow)\s*:/.test(r.style.cssText));
  const name = (e) => e.className || e.id || e.dataset.act, bare = [], painted = new Set(), weak = []; let n = 0;
  for (const e of document.querySelectorAll("button")) {
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    n++;
    if (!e.disabled) {
      const s = getComputedStyle(e), b = behind(e.parentElement);
      const edge = (parseFloat(s.borderTopWidth) >= 1 && ratio(over(rgba(s.borderTopColor), b), b) >= 1.2) || ratio(over(rgba(s.backgroundColor), b), b) >= 1.2;
      if (!edge && !e.querySelector("svg")) weak.push(name(e));
    }
    if (e.matches(PARTS)) continue;
    if (!e.classList.contains("btn")) { bare.push(name(e)); continue; }
    for (const p of paints) for (const sel of p.selectorText.split(/,(?![^(]*\))/)) if (e.matches(sel) && !/\.btn(?![\w-])/.test(sel)) painted.add(sel.trim());
  }
  return { n, bare: [...new Set(bare)], painted: [...painted], weak: [...new Set(weak)] };
};
const fails = [];
const check = (name, ok, detail = "") => { if (!ok) fails.push(name); console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail && !ok ? " — " + detail : ""}`); };
const browser = await chromium.launch();
try {
  await Promise.all(["light", "dark"].map(async (colorScheme) => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme, reducedMotion: "reduce" });
    await ctx.route(/cloudflareinsights|fonts\.(googleapis|gstatic)/, (r) => r.abort());
    const page = await ctx.newPage(); await page.goto(url, { waitUntil: "load" });
    await page.waitForFunction(() => !document.getElementById("intro"), null, { timeout: 8000 });
    // without the sign lib the buttons carry words (icon-law (g) judges that): say so, do not report it as a weak button
    const signs = await page.evaluate(() => !!window.DawnGlyph); check(`shared glyph lib loaded (${colorScheme})`, signs, "network: run again");
    if (!signs) return;
    for (const [k, go] of Object.entries(SURFACES)) {
      await page.evaluate(go); await page.waitForTimeout(350);
      const r = await page.evaluate(judgeButtons), at = `${k} 320px ${colorScheme}`;
      if (shots) await page.screenshot({ path: path.join(shots, `${colorScheme}-${k}.png`) });
      check(`(a) ${at}: every button wears .btn (${r.n} seen)`, r.n > 0 && !r.bare.length, r.bare.join(" | "));
      check(`(b) ${at}: only the .btn block paints a button`, !r.painted.length, r.painted.join(" | "));
      check(`(c) ${at}: every button shows it is one`, !r.weak.length, r.weak.join(" | "));
    }
  }));
} catch (e) { check("test run completed", false, String((e && e.stack) || e)); }
await browser.close();
console.log(fails.length ? `\none-button FAILED: ${fails.length} check(s)` : "\none-button ok");
process.exit(fails.length ? 1 : 0);
