// Night Detective — GAME ICON LAW pins (Hector 2026-12-24, conv-1771): 「只要有可能用icon就不可能顯示文字」.
// Fails if broken, on every surface (home, home solved, ask, scene, board, accuse, verdict won / wrong / lost), in all four
// languages, at 320x640 (narrowest phone), 360x740 and 390x844:
//   (a) a surface prints no word: only the one title in the header, numbers, and [data-design-lint~=skip] (the rank seal)
//   (b) every control has a name for a screen reader, and is at least 44px
//   (c) nothing is cut off or overlaps the tab bar; at 320x640 nothing needs scrolling
//   (d) the words are one tap away: guide, case, suspect, question, scene, clue and verdict sheets print them
//   (e) reading a question costs nothing, asking it costs one; a wrong open verdict does not show the real culprit
//   (f) a long press reads a clue and does not pick it
//   (g) without the glyph lib the signs fall back to words, never to blank buttons
// Usage: node icon-law.mjs [--file other.html | --url https://nightdetective.dawnstudio.app/] [--shots dir]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const shots = opt("--shots"); if (shots) fs.mkdirSync(shots, { recursive: true });
let url = opt("--url"), server = null;
if (!url) {
  const file = path.resolve(opt("--file") || path.join(here, "..", "index.html")), root = path.join(here, "..");
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname), f = p === "/" ? file : path.join(root, p);
    if (p !== "/" && (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory())) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${server.address().port}/`;
}
const fails = [];
const check = (name, ok, detail = "") => { if (!ok) fails.push(name); console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail && !ok ? " — " + detail : ""}`); };

// what the player sees right now
const look = () => {
  const vis = (e) => { for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === "none" || s.visibility === "hidden" || +s.opacity < 0.05) return false; } const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
  const words = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { const e = n.parentElement; if (/^(SCRIPT|STYLE)$/.test(e.tagName) || e.closest("h1,.dgs-veil,.dgs-gear,[data-design-lint~=skip]") || !vis(e)) continue; if (/\p{L}/u.test(n.textContent)) words.push(n.textContent.trim().slice(0, 20)); }
  const ctl = [...document.querySelectorAll("header button, main button")].filter(vis);
  const scr = document.querySelector(".screen"), box = scr.getBoundingClientRect(), bar = document.querySelector(".tabbar"), top = bar ? bar.getBoundingClientRect().top : innerHeight;
  const name = (e) => e.getAttribute("data-act") + ":" + (e.dataset.id || e.dataset.t || e.dataset.i || e.dataset.diff || "");
  const cut = [];
  for (const e of scr.querySelectorAll("button,.stat,.stars,.slot0,.facebox,.slot")) { if (!vis(e)) continue; const r = e.getBoundingClientRect(); if (r.left < 3 || r.right > innerWidth - 3) cut.push(e.className + " x"); if (bar && !bar.contains(e) && r.bottom > top + 1) cut.push(e.className + " under tabs"); }
  // siblings of a row may not run into each other
  for (const row of scr.querySelectorAll(".casehead,.strip,.qlist,.chipgrid,.diffrow,.diffbtn,.facts,.pair,.steps,.vacts,.charge,.handrow")) { const k = [...row.children].filter(vis).map((e) => e.getBoundingClientRect()); for (let i = 1; i < k.length; i++) if (k[i].left < k[i - 1].right - 1 && k[i].top < k[i - 1].bottom - 1) cut.push(row.className + " overlaps"); }
  const over = [...scr.querySelectorAll(".diffbtn,.caseart,.casebtn,.stage,.spot,.slot,.boardpins")].filter((e) => vis(e) && (e.scrollWidth > e.clientWidth + 8 || e.scrollHeight > e.clientHeight + 8)).map((e) => e.className + " overflows");
  return { words, unnamed: ctl.filter((e) => !(e.getAttribute("aria-label") || "").trim()).map(name), small: ctl.filter((e) => { const r = e.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; }).map(name),
    blank: ctl.filter((e) => !e.querySelector("svg") && !e.innerText.trim()).map(name), cut: [...new Set([...cut, ...over])], scroll: scr.scrollHeight - scr.clientHeight, bottom: box.bottom, h: innerHeight, title: document.querySelectorAll("h1").length };
};
const SURFACES = {
  home: () => { S.solvedCount = {}; S.caseResults = {}; S.screen = ""; renderHome(); },
  "home-solved": () => { S.solvedCount = { case1: true }; S.caseResults = { case1: { grade: "S", total: 100 } }; S.screen = ""; renderHome(); },
  ask: () => { resetCase(0, true); renderCase(); },
  "ask-asked": () => { resetCase(0, true); S.asked = { "0:bakeneko:0": true, "0:bakeneko:1": true }; renderCase(); },
  scene: () => { resetCase(0, true); S.tab = "scene"; S.examined = { "0:seat": true }; S.collected = { "seat-scratches": true }; renderCase(); },
  board: () => { resetCase(0, true); S.tab = "board"; Object.keys(cur().clues).forEach((k) => { S.collected[k] = true; S.pins[k] = "bakeneko"; }); S.pickClue = "bell-sound"; renderCase(); },
  "accuse-empty": () => { S.diff = "hell"; resetCase(0, true); S.tab = "accuse"; renderCase(); },
  accuse: () => { S.diff = "hell"; resetCase(0, true); S.tab = "accuse"; Object.keys(cur().clues).forEach((k) => { S.collected[k] = true; }); S.accuseWho = "tengu"; S.accuseClue = "gold-dust"; renderCase(); },
  "accuse-spent": () => { S.diff = "hell"; resetCase(0, true); S.tab = "accuse"; S.accused = 1; renderCase(); },
  "verdict-won": () => { S.diff = "normal"; resetCase(0, true); S.accuseWho = cur().culprit; S.accuseClue = cur().decisive; judge(); S.ceremonyDone = true; renderVerdict(); },
  "verdict-wrong": () => { S.diff = "normal"; resetCase(0, true); S.accuseWho = "tengu"; S.accuseClue = cur().decisive; judge(); S.ceremonyDone = true; renderVerdict(); },
  "verdict-half": () => { S.diff = "normal"; resetCase(0, true); S.accuseWho = cur().culprit; S.accuseClue = "lock-intact"; judge(); S.ceremonyDone = true; renderVerdict(); },
  "verdict-lost": () => { S.diff = "hell"; resetCase(0, true); S.accuseWho = "tengu"; S.accuseClue = cur().decisive; judge(); S.ceremonyDone = true; renderVerdict(); },
};
const browser = await chromium.launch();
const errors = [];
const open = async (viewport, block) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route(/cloudflareinsights|fonts\.(googleapis|gstatic)/, (r) => r.abort());
  if (block) await ctx.route(/dawn-glyph/, (r) => r.abort());
  const page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => !document.getElementById("intro"), null, { timeout: 5000 }).catch(() => {});
  return page;
};
const still = (page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect.getComputedTiming().endTime === Infinity));
const sheet = (page) => page.evaluate(() => ({ on: document.getElementById("sheet").classList.contains("on"), title: document.getElementById("sheettitle").textContent, text: document.getElementById("sheetbody").innerText }));

try {
  await Promise.all([[320, 640], [360, 740], [390, 844]].map(async ([width, height]) => {
    const page = await open({ width, height }); await page.waitForTimeout(4300); // the ⚙ lib measures its row until 4.2 s
    const head = await page.evaluate(() => document.querySelector(".topstrip").getBoundingClientRect().height);
    for (const [name, go] of Object.entries(SURFACES)) {
      const bad = { words: [], unnamed: [], small: [], blank: [], cut: [], scroll: [] };
      for (const lang of ["zh", "en", "ja", "ko"]) {
        await page.evaluate((l) => { S.lang = l; applyLangChrome(); }, lang);
        await page.evaluate(go); await still(page);
        const p = await page.evaluate(look);
        for (const k of ["words", "unnamed", "small", "blank", "cut"]) if (p[k].length) bad[k].push(lang + " " + p[k].slice(0, 4).join(", "));
        if (p.scroll > 1 || p.bottom > p.h + 1) bad.scroll.push(`${lang} ${p.scroll}px`);
        if (shots && lang === "zh") await page.screenshot({ path: path.join(shots, `${width}-${name}.png`) });
      }
      const at = `${name} ${width}x${height}`;
      check(`(a) ${at}: no word on the surface`, !bad.words.length, bad.words.join(" | "));
      check(`(b) ${at}: controls named, >= 44px, none blank`, !bad.unnamed.length && !bad.small.length && !bad.blank.length, JSON.stringify([bad.unnamed, bad.small, bad.blank]));
      check(`(c) ${at}: nothing cut off, fits one screen`, !bad.cut.length && !bad.scroll.length, [...bad.cut, ...bad.scroll].join(" | "));
    }
    check(`(c) header row stays put at ${width}px (>= 56px, not grown by the ⚙ lib)`, head >= 56 && head === await page.evaluate(() => document.querySelector(".topstrip").getBoundingClientRect().height), String(head));
    await page.context().close();
  }));

  // ---------- the words are one tap away
  const page = await open({ width: 320, height: 640 });
  const tap = async (sel) => { await page.click(sel); await page.waitForTimeout(280); return sheet(page); };
  const close = async () => { await page.click("#sheetclose"); };
  let s = await tap('[data-act="guide"]');
  check("(d) guide sheet: rules, difficulty and the line-up", s.on && /60/.test(s.text) && /地獄夜/.test(s.text) && /河童・淵三/.test(s.text), s.text.slice(0, 80));
  check("(d) the page behind a sheet is inert", await page.evaluate(() => app.hasAttribute("inert")));
  await page.keyboard.press("Escape");
  check("(d) Escape closes it and focus returns to the opener", !(await sheet(page)).on && await page.evaluate(() => document.activeElement.dataset.act === "guide" && !app.hasAttribute("inert")));
  s = await tap('.caseart[data-i="1"]'); check("(d) case sheet: title and story", s.title === "天岩戶熄燈案" && /長明燈無故熄滅/.test(s.text), s.title); await close();
  await page.click('[data-act="open"][data-i="0"]'); await page.waitForFunction(() => S.screen === "case" && document.getElementById("wipe").className === ""); await page.waitForTimeout(300);
  await page.click('.strip [data-id="bakeneko"]');   // a first case opens on a suspect with a clue (first-case.mjs); the tell is on this one
  s = await tap(".stage"); check("(d) suspect sheet: name and trait", s.title === "化貓・小鈴" && /頸掛金鈴/.test(s.text)); await close();
  s = await tap('.qbtn[data-q="1"]');
  check("(d) question sheet prints the question", /你頸上的金鈴/.test(s.text), s.text);
  check("(e) reading a question costs nothing", await page.evaluate(() => countAsked()) === 0);
  s = await tap('#sheet [data-act="ask"]');
  check("(e) asking it costs one and prints the answer", await page.evaluate(() => countAsked()) === 1 && /她答得太快/.test(s.text), s.text);
  check("(e) the tell shows on the face", await page.evaluate(() => !!document.querySelector("#sheet .expr-nervous") && !!document.querySelector(".stage .expr-nervous")));
  await close();
  s = await tap('.qbtn[data-q="1"]'); check("(e) an asked question can be read again for free", /她答得太快/.test(s.text) && await page.evaluate(() => countAsked()) === 1); await close();
  await page.click('.tabbar [data-t="scene"]');
  s = await tap('.spot[data-id="seat"]'); check("(d) scene sheet: place, trace and clue", s.title === "祠堂玉座" && /玉座爪痕/.test(s.text) && await page.evaluate(() => !!S.collected["seat-scratches"]), s.text); await close();
  await page.click('.tabbar [data-t="board"]');
  await page.click('.chipbtn[data-id="seat-scratches"]');
  s = await tap('.handrow [data-act="clueinfo"]'); check("(d) clue sheet from the picked clue", s.title === "玉座爪痕" && /細而淺/.test(s.text)); await close();
  await page.click('.chipbtn[data-id="seat-scratches"]');
  const b = await page.locator('.chipbtn[data-id="seat-scratches"]').boundingBox();
  await page.mouse.move(b.x + 20, b.y + 20); await page.mouse.down(); await page.waitForTimeout(620); await page.mouse.up(); await page.waitForTimeout(60);
  s = await sheet(page); check("(f) a long press reads the clue, and does not pick it", s.on && s.title === "玉座爪痕" && await page.evaluate(() => S.pickClue === null), JSON.stringify(s)); await page.waitForTimeout(350); await close();
  check("(f) the close button works right after a long press", !(await sheet(page)).on);
  await page.evaluate(SURFACES["verdict-wrong"]);
  s = await tap('[data-act="verdictinfo"]'); check("(e) wrong but open: neither the face nor the sheet gives the culprit away", !/小鈴/.test(s.text) && await page.evaluate(() => !!document.querySelector(".verdictbox .face-tengu") && !document.querySelector(".verdictbox .face-bakeneko")), s.text); await close();
  await page.evaluate(SURFACES["verdict-won"]);
  s = await tap('[data-act="verdictinfo"]'); check("(d) solved: the truth is in the sheet", /亡母金鈴/.test(s.text)); await close();
  // every sign the game names exists in the lib that was served
  const ids = await page.evaluate(() => { const o = new Set(); CASES.forEach((c) => { o.add(c.g); c.scenes.forEach((x) => o.add(x.g)); Object.values(c.clues).forEach((x) => o.add(x.g)); Object.values(c.interviews).forEach((q) => { q.forEach((x) => o.add(x.g)); if (new Set(q.map((x) => x.g)).size < q.length) o.add("twice in one row"); }); }); return [...o].filter((x) => !x || !DawnGlyph.has(x)); });
  check("every case, scene, clue and question has its own sign in the shared lib", !ids.length, ids.join(", "));
  await page.context().close();

  // ---------- lib missing
  const bare = await open({ width: 320, height: 640 }, true);
  const blanks = [];
  for (const k of ["home", "ask", "scene", "board", "accuse", "verdict-won"]) { await bare.evaluate(SURFACES[k]); await still(bare); const p = await bare.evaluate(look); if (p.blank.length || !p.words.length) blanks.push(k + " " + p.blank.join(",")); }
  check("(g) glyph lib blocked: words instead of blank buttons", !blanks.length, blanks.join(" | "));
  check("no page errors", !errors.length, errors.join(" | "));
} catch (e) { check("test run completed", false, String((e && e.stack) || e)); }
await browser.close(); if (server) server.close();
console.log(fails.length ? `\nicon-law FAILED: ${fails.length} check(s)` : "\nicon-law ok");
process.exit(fails.length ? 1 : 0);
