// Night Detective 夜案 — GAME FOCUS LOCK + difficulty doctrine pins (2026-12-07).
// Fails if broken:
//   (i)   the shared lock toggle sits in the top corner, >=44px hit area, icon >=22px, and its icon swaps on tap
//   (ii)  while locked the play surface does not scroll or shift, and nothing appears over it mid-round
//         (no full-screen impact word, no flying chip, no particles, no whole-screen re-slide on a tap)
//   (iii) a round start (open case / retry / next / continue) sets locked, also after a manual unlock;
//         round end (verdict, back to case list) releases it
//   (iv)  the top difficulty (地獄夜) changes the named numbers: free questions 6→3, cost per extra
//         question 1→3, accusations ∞→1 (a wrong one loses the case), grade thresholds raised, clue hints off
//
// Usage:
//   node tests/focus-lock.mjs                       # the repo's index.html, served locally
//   node tests/focus-lock.mjs --file other.html     # any other build (e.g. the pre-fix one, to prove it fails)
//   node tests/focus-lock.mjs --url https://nightdetective.dawnstudio.app/   # the live site
//   --shot out.png                                  # save a 390x844 mid-round screenshot (locked)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const shot = opt("--shot");

let url = opt("--url"), server = null;
if (!url) {
  const file = path.resolve(opt("--file") || path.join(here, "..", "index.html"));
  const root = path.dirname(file);
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const f = p === "/" ? file : path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${server.address().port}/`;
}

const fails = [];
const check = (name, ok, detail = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`); if (!ok) fails.push(name); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await ctx.route(/cloudflareinsights|fonts\.(googleapis|gstatic)/, (r) => r.abort());
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

const lockState = () => page.evaluate(() => { const b = document.getElementById("locktoggle"); return b ? b.getAttribute("data-state") : null; });
const iconState = () => page.evaluate(() => { const s = document.querySelector("#locktoggle svg"); return s ? s.getAttribute("data-state") : null; });
// open a case and wait until the lamp wipe has finished and the board is settled
const openCase = async (i) => {
  await page.click(`[data-act="open"][data-i="${i}"]`);
  await page.waitForFunction(() => S.screen === "case" && document.getElementById("wipe").className === "");
  await page.waitForTimeout(350);
};
// the words live in a sheet the player opens: read the question, ask it, close the sheet
const askQ = async (qi) => { await page.click(`.qbtn[data-act="readq"][data-q="${qi}"]`); await page.click('#sheet [data-act="ask"]'); await page.click("#sheetclose"); };
const examine = async () => { await page.click('[data-act="examine"]'); await page.click("#sheetclose"); };
const goHome = async () => { await page.evaluate(() => { roundEnd(); renderHome(); }); };
const accuseAndWait = async () => {
  await page.click('[data-act="accuse"]');
  await page.waitForFunction(() => S.screen === "verdict", null, { timeout: 5000 });
  await page.waitForTimeout(150);
};
// everything the player looks at mid-round, measured at once
const layout = () => page.evaluate(() => {
  const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height)]; };
  const scr = document.querySelector(".screen");
  return {
    head: r(".casehead"), strip: r(".strip"), stage: r(".stage"), tabbar: r(".tabbar"),
    scrollY: window.scrollY, docTop: document.scrollingElement.scrollTop, appTop: document.getElementById("app").scrollTop,
    screenAnims: scr ? scr.getAnimations().filter((x) => x.playState === "running").length : -1,   // the one round-start entrance has finished by now
    screenTransform: scr ? getComputedStyle(scr).transform : null,
    overlays: {
      impact: document.getElementById("impact").classList.contains("show"),
      flychip: document.querySelectorAll(".flychip").length,
    },
  };
});

try {
  await page.goto(url, { waitUntil: "load" });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: "load" });
  await page.waitForFunction(() => !document.getElementById("intro"), null, { timeout: 5000 }).catch(() => {});
  // the particle canvas must stay empty mid-round: count drawn particles via the engine's own list
  const fxCount = () => page.evaluate(() => (typeof parts !== "undefined" ? parts.length : 0));

  // ---------- (i) toggle present, geometry, icon swap
  const g = await page.evaluate(() => {
    const b = document.getElementById("locktoggle"); if (!b) return null;
    const r = b.getBoundingClientRect(), s = b.querySelector("svg"), sr = s ? s.getBoundingClientRect() : { width: 0, height: 0 };
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { w: r.width, h: r.height, top: r.top, right: innerWidth - r.right, iw: sr.width, ih: sr.height, shared: b.hasAttribute("data-dawn-focus-lock"), inTop: !!b.closest(".topstrip"), hit: !!hit && b.contains(hit) };
  });
  check("(i) lock toggle present (the shared Dawn component)", !!g && g.shared, JSON.stringify(g));
  check("(i) toggle sits in the top corner", !!g && g.inTop && g.top < 70 && g.right < 90, g && `top ${g.top} right-gap ${g.right}`);
  check("(i) toggle hit area >= 44px and tappable", !!g && g.w >= 44 && g.h >= 44 && g.hit, g && `${g.w}x${g.h}`);
  check("(i) toggle icon >= 22px", !!g && g.iw >= 22 && g.ih >= 22, g && `${g.iw}x${g.ih}`);
  check("(i) home screen starts unlocked", (await lockState()) === "unlocked" && (await iconState()) === "unlocked");
  await page.click("#locktoggle");
  check("(i) one tap → locked, icon swaps to the closed padlock", (await lockState()) === "locked" && (await iconState()) === "locked");
  await page.click("#locktoggle");
  check("(i) another tap → unlocked, icon swaps back", (await lockState()) === "unlocked" && (await iconState()) === "unlocked");

  // ---------- (iv) difficulty picker on the start screen
  const picker = await page.$$eval(".diffbtn", (bs) => bs.map((b) => { const r = b.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { d: b.dataset.diff, on: b.getAttribute("aria-checked"), h: r.height, bottom: r.bottom, txt: b.getAttribute("aria-label") || "", hit: !!hit && b.contains(hit) }; }));
  check("(iv) difficulty picker has 3 tiers incl. hell, 捕快 (normal) preselected", picker.length === 3 && picker.some((p) => p.d === "hell") && picker.find((p) => p.d === "normal")?.on === "true", JSON.stringify(picker.map((p) => p.d + ":" + p.on)));
  check("(iv) difficulty buttons >= 44px, visible and tappable at 390x844", picker.length === 3 && picker.every((p) => p.h >= 44 && p.bottom <= 844 && p.hit), picker.map((p) => p.h + "@" + Math.round(p.bottom)).join(","));
  check("(iv) top tier named in the game's voice (地獄)", picker.some((p) => p.d === "hell" && /地獄/.test(p.txt)));
  const cardsFit = await page.$$eval(".casecard", (cs) => cs.every((c) => c.getBoundingClientRect().bottom <= innerHeight));
  check("(iv) picker does not push the case cards off the 390x844 home screen", cardsFit);

  // ---------- (iii) round start locks; (ii) locked surface does not move
  await openCase(0);
  check("(iii) opening a case (round start) sets locked", (await lockState()) === "locked" && (await iconState()) === "locked");
  check("(ii) locked page is pinned (html.dawn-focus-locked)", await page.evaluate(() => document.documentElement.classList.contains("dawn-focus-locked")));

  const base = await layout();
  const same = (a, b) => JSON.stringify([a.head, a.strip, a.stage, a.tabbar]) === JSON.stringify([b.head, b.strip, b.stage, b.tabbar]);
  const stillOk = (l) => l.scrollY === 0 && l.docTop === 0 && l.appTop === 0 && l.screenAnims === 0 && (l.screenTransform === "none" || l.screenTransform === null || l.screenTransform === "matrix(1, 0, 0, 1, 0, 0)") && !l.overlays.impact && l.overlays.flychip === 0;
  check("(ii) baseline mid-round surface is still", stillOk(base), JSON.stringify(base));

  // ask every question of the first two suspects (several yield clues) — the board must not move
  const sus = await page.evaluate(() => cur().suspects.slice(0, 2));
  let moved = [], noisy = [], fxSeen = 0;
  for (const sid of sus) {
    await page.click(`.strip [data-act="focus"][data-id="${sid}"]`);
    await page.waitForTimeout(40);
    const n = await page.$$eval('.qbtn[data-act="readq"]', (bs) => bs.length);
    for (let qi = 0; qi < n; qi++) {
      await askQ(qi);
      await page.waitForTimeout(30);
      const l = await layout(); fxSeen = Math.max(fxSeen, await fxCount());
      if (!same(base, l)) moved.push(`${sid}#${qi} ${JSON.stringify([l.head, l.strip, l.stage, l.tabbar])}`);
      if (!stillOk(l)) noisy.push(`${sid}#${qi} ${JSON.stringify({ a: l.screenAnims, t: l.screenTransform, o: l.overlays })}`);
    }
  }
  const gotClues = await page.evaluate(() => collectedList(cur()).length);
  check("(ii) asking questions found clues (the stress path ran)", gotClues >= 2, `clues ${gotClues}`);
  check("(ii) the board does not shift while asking (head, strip, stage, tabbar fixed)", moved.length === 0, moved.slice(0, 3).join(" | "));
  check("(ii) no whole-screen re-slide, impact word or flying chip on a tap", noisy.length === 0, noisy.slice(0, 3).join(" | "));
  check("(ii) no particles over the board mid-round", fxSeen === 0, `particles ${fxSeen}`);

  // scene: examining a spot gives a clue without anything flying over the surface
  await page.click('.tabbar [data-t="scene"]');
  await page.waitForTimeout(60);
  await examine();
  await page.waitForTimeout(60);
  const sc = await layout(); fxSeen = await fxCount();
  check("(ii) examining a scene spot: no impact word / chip / particles / re-slide", stillOk(sc) && fxSeen === 0, JSON.stringify({ o: sc.overlays, a: sc.screenAnims, fx: fxSeen }));

  // board: pinning a clue gives no full-screen word
  await page.click('.tabbar [data-t="board"]');
  await page.waitForTimeout(60);
  await page.click('.chipbtn[data-act="pickclue"]');
  await page.click('.strip [data-act="boardsel"]');
  await page.waitForTimeout(40);
  const bd = await layout();
  check("(ii) pinning a clue: no impact word over the board", stillOk(bd), JSON.stringify(bd.overlays));

  // gestures and programmatic scroll cannot move the locked page
  const g0 = await layout();
  await page.mouse.move(195, 500); await page.mouse.wheel(0, 600);
  await page.touchscreen.tap(195, 600).catch(() => {});
  await page.evaluate(() => { window.scrollTo(0, 400); document.scrollingElement.scrollTop = 400; });
  await page.waitForTimeout(80);
  const g1 = await layout();
  check("(ii) wheel + programmatic scroll do not move the locked page", g1.scrollY === 0 && g1.docTop === 0 && same(g0, g1), JSON.stringify({ y: g1.scrollY, d: g1.docTop }));
  if (shot) { await page.click('.tabbar [data-t="ask"]'); await page.waitForTimeout(400); await page.screenshot({ path: shot }); }

  // manual unlock is respected mid-round, then the next round start re-locks
  await page.click("#locktoggle");
  check("(iii) manual unlock mid-round is respected", (await lockState()) === "unlocked");
  await page.evaluate(() => renderCase());
  check("(iii) an in-case re-render does not re-lock behind the player's back", (await lockState()) === "unlocked");
  await goHome();
  check("(iii) back to case list (round end) → unlocked", (await lockState()) === "unlocked");
  await openCase(0);
  check("(iii) next round start re-locks after a manual unlock", (await lockState()) === "locked");

  // ---------- (iv) numbers: normal (捕快) keeps the original formula; hell (地獄夜) changes it
  const nums = await page.evaluate(() => {
    const c = cur(); const out = {};
    const ids = Object.keys(c.clues);
    for (const k of ["normal", "hell"]) {
      S.diff = k; S.accused = 0;
      S.asked = {}; for (let i = 0; i < 9; i++) S.asked[S.caseIdx + ":x:" + i] = true;   // 9 questions asked
      S.pins = {}; S.accuseWho = c.culprit; S.accuseClue = c.decisive;
      const r = judge(); out[k] = { eff: r.effScore, total: r.total, grade: r.grade };
    }
    S.diff = "normal"; S.accused = 0;
    out.tbl = { n: DIFFS.normal, h: DIFFS.hell };
    return out;
  });
  check("(iv) 捕快 keeps the original numbers (6 free asks, −1 each, grades 90/75/55/35, accusations ∞)",
    nums.tbl.n.freeAsks === 6 && nums.tbl.n.askCost === 1 && nums.tbl.n.accusations === 0 && nums.tbl.n.grades.join() === "90,75,55,35" && nums.normal.eff === 12, JSON.stringify(nums.normal));
  check("(iv) 地獄夜 changes the named numbers (3 free asks, −3 each, 1 accusation, grades 95/85/65/45)",
    nums.tbl.h.freeAsks === 3 && nums.tbl.h.askCost === 3 && nums.tbl.h.accusations === 1 && nums.tbl.h.grades.join() === "95,85,65,45", JSON.stringify(nums.tbl.h));
  check("(iv) same play, harder score on 地獄夜 (9 asks: efficiency 12 → 0)", nums.normal.eff === 12 && nums.hell.eff === 0 && nums.hell.total < nums.normal.total, JSON.stringify(nums));

  // hell through the UI: picked on home, persisted, hints gone, one wrong accusation loses the case
  await goHome();
  await page.click('.diffbtn[data-diff="hell"]');
  check("(iv) picking 地獄夜 is persisted", await page.evaluate(() => localStorage.getItem("yean-diff-v1") === "hell" && S.diff === "hell"));
  await page.reload({ waitUntil: "load" });
  await page.waitForFunction(() => !document.getElementById("intro"), null, { timeout: 5000 }).catch(() => {});
  check("(iv) 地獄夜 survives a reload", await page.$eval('.diffbtn[data-diff="hell"]', (b) => b.getAttribute("aria-checked")) === "true");
  await page.evaluate(() => { S.progress = {}; });
  await openCase(0);
  await page.evaluate(() => resetCase(S.caseIdx, true)); await page.evaluate(() => renderCase());
  // count over all suspects, on both tiers: the hint badge must exist on 捕快 for its absence here to mean anything
  const hints = await page.evaluate(() => { const n = {}; for (const d of ["normal", "hell"]) { S.diff = d; n[d] = 0; for (const id of cur().suspects) { S.focus = id; renderCase(); n[d] += document.querySelectorAll(".qbtn .hint").length; } } S.focus = cur().suspects[0]; renderCase(); return n; });
  check("(iv) 地獄夜 hides the 'may yield a clue' hints", hints.hell === 0 && hints.normal === 5, JSON.stringify(hints));
  // collect one clue, then accuse the wrong spirit
  await askQ(0);
  await page.click('.tabbar [data-t="scene"]'); await examine();
  await page.click('.tabbar [data-t="accuse"]');
  check("(iv) 地獄夜 shows 'accusations left 1'", /1/.test((await page.$eval("#accleft", (e) => e.textContent).catch(() => "")) || ""));
  const wrong = await page.evaluate(() => cur().suspects.find((s) => s !== cur().culprit));
  await page.click(`.strip [data-act="accusewho"][data-id="${wrong}"]`);
  await page.click('.chipbtn[data-act="accuseclue"]');
  await accuseAndWait();
  check("(iii) verdict (round end) releases the lock", (await lockState()) === "unlocked");
  const lost = await page.evaluate(() => ({ lost: S.result.lost, cont: !!document.querySelector('[data-act="continue"]'), retry: !!document.querySelector('[data-act="retry"]') }));
  check("(iv) 地獄夜: one wrong accusation loses the case (no 'keep investigating', only re-investigate)", lost.lost && !lost.cont && lost.retry, JSON.stringify(lost));
  await page.click('[data-act="retry"]');
  await page.waitForTimeout(100);
  check("(iii) re-investigate (round start) sets locked", (await lockState()) === "locked");

  // normal tier, same wrong accusation: the case stays open
  await goHome();
  await page.click('.diffbtn[data-diff="normal"]');
  await openCase(0);
  await page.evaluate(() => { resetCase(S.caseIdx, true); renderCase(); });
  await askQ(0);
  await page.click('.tabbar [data-t="scene"]'); await examine();
  await page.click('.tabbar [data-t="accuse"]');
  check("(iv) 捕快 shows no accusation limit", !(await page.$("#accleft")));
  await page.click(`.strip [data-act="accusewho"][data-id="${wrong}"]`);
  await page.click('.chipbtn[data-act="accuseclue"]');
  await accuseAndWait();
  check("(iv) 捕快: a wrong accusation keeps the case open ('keep investigating')", !!(await page.$('[data-act="continue"]')));
  await page.click('[data-act="continue"]');
  check("(iii) keep investigating (round start) sets locked", (await lockState()) === "locked");

  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) {
  check("test run completed", false, String(e && e.stack || e));
} finally {
  await browser.close();
  if (server) server.close();
}
if (fails.length) { console.log(`\nfocus-lock FAILED: ${fails.length} check(s)`); process.exit(1); }
console.log("\nfocus-lock ok");
