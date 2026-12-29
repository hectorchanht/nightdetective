// Night Detective: the game itself, not its looks. No network: every outside request is refused, so the shared Dawn libs are
// missing throughout and the run also proves the game is playable without them.
// Fails if broken:
//   (a) case data: four languages everywhere, every clue can be found, the decisive clue points at the culprit
//   (b) both cases can be played by taps from the case list to a 100 / S verdict, and on to the next case
//   (c) score and grade follow the printed formula on every tier (expected numbers are written here, not read from the game)
//   (d) the save: progress, best result, language and difficulty survive a reload; a bad save never stops the game
//   (e) the board: pin, move, unpin; the ceremony ends on the same numbers whether watched or skipped
//   (f) sound off is silent, missing audio is harmless; the intro lifts by itself; reduced motion skips the theatre
//   (g) what the game prints is what it does: rules, tiers, the price on a question, the verdict sheet
//   (h) a scene cut short: language change, reload or a second tap during the lamp wipe, the accusation or the ceremony
// KNOWN lists checks that fail today because of a reported bug. They print BUG and do not turn the run red; once the bug is
// fixed the run does turn red until its line is taken off the list, so a fix is never left unguarded.
// Usage: node game-core.mjs [--file other.html | --url https://nightdetective.dawnstudio.app/] [--browser webkit]
//   webkit = the engine of Safari on iPhone; once per machine: npx playwright install webkit
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as playwright from "playwright";

const KNOWN = {
  "(d) sound off survives a reload": "drift-sound-setting-not-saved-2026-12-29",
  "(d) a case lost on 地獄夜 stays lost after switching to 捕快": "drift-hell-night-limit-can-be-bypassed-2026-12-29",
  "(d) a wrong accusation on 捕快 does not use up the one of 地獄夜": "drift-hell-night-limit-can-be-bypassed-2026-12-29",
  "(d) a case solved on 地獄夜 is not called lost when reopened": "coverage-solved-hell-case-says-lost-2026-12-29",
  "(e) Enter twice on the charge judges once": "coverage-double-enter-judges-twice-2026-12-29",
  "(g) the guide says the first questions are free, in four languages": "drift-guide-says-every-question-costs-2026-12-29",
  "(d) an old tab does not wipe a result won in a newer one": "coverage-old-tab-wipes-progress-2026-12-29",
};
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), opt = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
let url = opt("--url");
const html = url ? await (await fetch(url)).text() : fs.readFileSync(path.resolve(opt("--file") || path.join(root, "index.html")));
const server = http.createServer((req, res) => { if (req.url !== "/") { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); res.end(html); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
url ||= `http://127.0.0.1:${server.address().port}/`;

const fails = [], seen = new Set();
const check = (name, ok, detail = "") => {
  seen.add(name);
  if (KNOWN[name]) { if (ok) fails.push(name); console.log(ok ? `FAIL ${name} — fixed: take it off KNOWN` : `BUG  ${name} — ${KNOWN[name]}`); return; }
  if (!ok) fails.push(name); console.log(`${ok ? "ok  " : "FAIL"} ${name}${!ok && detail ? " — " + detail : ""}`);
};
const host = new URL(url).hostname, engine = opt("--browser") || "chromium";
const browser = await playwright[engine].launch(), errors = [];
// reduced motion by default: no intro, no wipe, a short accusation scene
const open = async ({ motion = false, init, arg } = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: motion ? "no-preference" : "reduce" });
  ctx.setDefaultTimeout(8000);
  await ctx.route((u) => u.hostname !== host, (r) => r.abort());
  if (init) await ctx.addInitScript(init, arg);
  return visit(ctx);
};
const visit = async (ctx) => { const page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(String(e).slice(0, 200))); await page.goto(url); return page; };
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("yean-save-v1")));
const tab = (page, t) => page.click(`.tabbar [data-t="${t}"]`);
const verdict = async (page) => { await page.click('[data-act="accuse"]'); await page.waitForFunction(() => S.screen === "verdict"); };
const home = (page) => page.click('[data-act="home"]');
const start = (page, i) => page.click(`[data-act="open"][data-i="${i}"]`);
const accuse = async (page, who, clue) => { await tab(page, "accuse"); await page.click(`[data-act="accusewho"][data-id="${who}"]`); await page.click(`[data-act="accuseclue"][data-id="${clue}"]`); await verdict(page); };
const spot = async (page, id) => { await tab(page, "scene"); await page.click(`.spot[data-id="${id}"]`); await page.click("#sheetclose"); };
const pin = async (page, clue, who) => { await page.click(`[data-act="pickclue"][data-id="${clue}"]`); await page.click(`[data-act="boardsel"][data-id="${who}"]`); };
const shown = (page) => page.evaluate(() => ({ grade: document.getElementById("gradeseal").textContent, total: document.querySelector("#totalpill .num").textContent, rows: [...document.querySelectorAll(".scoregrid .v")].map((e) => e.textContent) }));
const run = async (what, fn) => { try { await fn(); } catch (e) { check(`${what}: ran to the end`, false, String((e && e.stack) || e).slice(0, 600)); } };

await run("(a) case data", async () => {
  const page = await open();
  const bad = await page.evaluate(() => {
    const out = [], LANGS = ["zh", "en", "ja", "ko"];
    const walk = (o, at) => { if (!o || typeof o !== "object") return; if ("zh" in o || "en" in o) { for (const l of LANGS) if (typeof o[l] !== "string" || !o[l].trim()) out.push(`${at}.${l} empty`); return; } for (const k of Object.keys(o)) walk(o[k], at + "." + k); };
    walk(ROSTER, "ROSTER"); walk(CASES, "CASES"); walk(UI, "UI"); walk(DIFFS, "DIFFS");
    for (const c of CASES) {
      const from = {}, add = (id, where) => { (from[id] = from[id] || []).push(where); };
      c.scenes.forEach((s) => add(s.clue, "scene")); Object.values(c.interviews).flat().forEach((q) => { if (q.clue) add(q.clue, "talk"); });
      for (const id of Object.keys(c.clues)) { if ((from[id] || []).join() !== c.clues[id].type) out.push(`${c.id} ${id}: type ${c.clues[id].type}, found by ${from[id] || "nothing"}`); if (!c.suspects.includes(c.clues[id].about)) out.push(`${c.id} ${id}: about nobody`); }
      for (const id of Object.keys(from)) if (!c.clues[id]) out.push(`${c.id}: ${id} is no clue`);
      if (!c.suspects.includes(c.culprit)) out.push(c.id + ": culprit is no suspect");
      if (!c.clues[c.decisive] || c.clues[c.decisive].about !== c.culprit) out.push(c.id + ": decisive clue does not point at the culprit");
      for (const s of c.suspects) if (!ROSTER[s] || !(c.interviews[s] || []).length) out.push(`${c.id}: ${s} unknown or has no question`);
    }
    if (new Set(CASES.map((c) => c.id)).size !== CASES.length) out.push("two cases share an id");
    return out;
  });
  check("(a) every text in four languages; every clue found in exactly one place; each case can be closed", !bad.length, bad.slice(0, 5).join(" | "));
  const keys = [...new Set([...html.toString().matchAll(/\bu\("(\w+)"\)/g)].map((m) => m[1]))], gone = await page.evaluate((k) => k.filter((x) => !UI[x]), keys);
  check("(a) every text key the code asks for exists", keys.length > 40 && !gone.length, gone.join(", "));
  await page.context().close();
});

await run("(b) full play", async () => {
  const page = await open();
  const facts = await page.evaluate(() => CASES.map((c) => ({ culprit: c.culprit, decisive: c.decisive, scenes: c.scenes.map((s) => s.id), about: Object.entries(c.clues).map(([k, v]) => [k, v.about]), asks: Object.entries(c.interviews).flatMap(([s, qs]) => qs.map((q, i) => [s, i, q.clue]).filter((x) => x[2])) })));
  await start(page, 0);
  for (const [i, c] of facts.entries()) {
    check(`(b) case ${i + 1} opens with nothing found`, await page.evaluate((n) => S.caseIdx === n && !collectedList(cur()).length && !countAsked(), i));
    await tab(page, "ask");
    for (const [who, q] of c.asks) { await page.click(`[data-act="focus"][data-id="${who}"]`); await page.click(`.qbtn[data-q="${q}"]`); await page.click('#sheet [data-act="ask"]'); await page.click("#sheetclose"); }
    for (const s of c.scenes) await spot(page, s);
    check(`(b) case ${i + 1}: taps alone find all ${c.about.length} clues`, await page.evaluate(() => collectedList(cur()).length) === c.about.length);
    await tab(page, "board"); for (const [clue, who] of c.about) await pin(page, clue, who);
    await accuse(page, c.culprit, c.decisive);
    const v = await shown(page);
    check(`(b) case ${i + 1}: all found, all pinned right, right charge = 100, S`, v.total === "100 / 100" && v.grade === "S" && v.rows.join() === "60 / 60,25 / 25,15 / 15", JSON.stringify(v));
    const next = await page.$('[data-act="next"]');
    check(`(b) case ${i + 1}: ${i + 1 < facts.length ? "leads to the next case" : "is the last, no way on"}`, !!next === (i + 1 < facts.length));
    if (next) await next.click();
  }
  await home(page);
  check("(b) the case list shows both solved with their score", (await page.$$eval(".casecard .facts", (f) => f.map((e) => /100/.test(e.textContent)))).join() === "true,true");
  await page.context().close();
});

await run("(c) score", async () => {
  const page = await open();
  // the printed formula: case 60 (culprit only 30), board 25 by share of right pins, efficiency 15 less the cost of questions over the free ones
  const TIER = { apprentice: [10, 1, [85, 70, 50, 30]], normal: [6, 1, [90, 75, 55, 35]], hell: [3, 3, [95, 85, 65, 45]] };
  const got = await page.evaluate((tiers) => {
    const out = [];
    for (const diff of tiers) for (const charge of ["both", "who", "clue", "none"]) for (let pins = 0; pins <= 8; pins++) for (let right = 0; right <= pins; right++) for (let asked = 0; asked <= 15; asked++) {
      S.diff = diff; resetCase(0, true); const c = cur(), ids = Object.keys(c.clues);
      ids.slice(0, pins).forEach((id, i) => { const about = c.clues[id].about; S.pins[id] = i < right ? about : c.suspects.find((s) => s !== about); });
      for (let i = 0; i < asked; i++) S.asked["0:q:" + i] = true;
      S.asked["1:q:0"] = true; // a question of the other case does not count here
      S.accuseWho = charge === "both" || charge === "who" ? c.culprit : c.suspects.find((s) => s !== c.culprit);
      S.accuseClue = charge === "both" || charge === "clue" ? c.decisive : ids.find((k) => k !== c.decisive);
      const r = judge(); out.push([diff, charge, pins, right, asked, r.caseScore, r.boardScore, r.effScore, r.total, r.grade, r.solved, r.lost]);
    }
    return out;
  }, Object.keys(TIER));
  const wrong = [], grades = new Set();
  for (const [diff, charge, pins, right, asked, ...r] of got) {
    const [free, cost, g] = TIER[diff], k = charge === "both" ? 60 : charge === "who" ? 30 : 0, b = pins ? Math.round((25 * right) / pins) : 0, e = Math.max(0, 15 - Math.max(0, asked - free) * cost), t = k + b + e;
    const want = [k, b, e, t, t >= g[0] ? "S" : t >= g[1] ? "A" : t >= g[2] ? "B" : t >= g[3] ? "C" : "D", charge === "both", charge !== "both" && diff === "hell"];
    grades.add(diff + want[4]); if (r.join() !== want.join()) wrong.push(`${diff} ${charge} pins ${right}/${pins} asked ${asked}: got ${r}, want ${want}`);
  }
  check(`(c) ${got.length} verdicts match the printed formula on three tiers`, got.length === 3 * 4 * 45 * 16 && !wrong.length, wrong.slice(0, 3).join(" | "));
  check("(c) the run reached every grade on every tier", grades.size === 15, [...grades].join(" "));
  await page.context().close();
});

await run("(d) save", async () => {
  const page = await open(), again = () => page.reload();
  const state = () => page.evaluate(() => JSON.stringify([S.collected, S.asked, S.examined, S.pins, S.accused]));
  await start(page, 0); await page.click('.qbtn[data-q="0"]'); await page.click('#sheet [data-act="ask"]'); await page.click("#sheetclose");
  await spot(page, "gate"); await tab(page, "board"); await pin(page, "gold-dust", "bakeneko"); await accuse(page, "tengu", "gold-dust");
  const before = await state(); await again(); await start(page, 0);
  check("(d) found, asked, examined, pinned and accused survive a reload", before === await state() && /gold-dust.*bakeneko.*1\]$/.test(before), before + " / " + await state());
  await page.evaluate(() => renderHome());
  await start(page, 1); check("(d) the other case starts clean", await page.evaluate(() => !countAsked() && !collectedList(cur()).length && !S.accused));
  await page.evaluate(() => renderHome()); await start(page, 0); check("(d) and the first one is still as it was", before === await state());

  await accuse(page, "tengu", "gold-dust"); check("(d) an unsolved case is not stored as solved", !(await saved(page)).solvedCount.case1 && !(await saved(page)).caseResults.case1);
  await page.click('[data-act="continue"]'); await spot(page, "well"); await accuse(page, "bakeneko", "paw-prints");
  check("(d) nor is one with the right culprit and the wrong clue", await page.evaluate(() => S.result.whoOK) && !(await saved(page)).solvedCount.case1 && !(await saved(page)).caseResults.case1);
  await page.click('[data-act="continue"]'); check("(d) carrying on keeps the clues", await page.evaluate(() => !!S.collected["gold-dust"]));
  await accuse(page, "bakeneko", "gold-dust"); const best = (await saved(page)).caseResults.case1;
  check("(d) a solved case is stored with its score", best && best.total === 100 && best.grade === "S", JSON.stringify(best));
  await page.click('[data-act="retry"]'); check("(d) starting over clears the case, on disk too", await page.evaluate(() => !collectedList(cur()).length && !Object.keys(S.pins).length) && !Object.keys((await saved(page)).progress.case1.collected).length);
  await spot(page, "gate"); await accuse(page, "bakeneko", "gold-dust");
  check("(d) a worse replay keeps the best result", (await page.evaluate(() => S.result.total)) === 75 && (await saved(page)).caseResults.case1.total === 100);

  for (const [lang, htmlLang, title] of [["en", "en", "Night Detective"], ["ja", "ja", "玉降夜案"], ["ko", "ko", "옥강야안"], ["zh", "zh-Hant", "玉降夜案"]]) {
    await page.click("#langbtn"); await page.click(`#langrow [data-lang="${lang}"]`); await again();
    const g = await page.evaluate(() => [S.lang, document.documentElement.lang, document.getElementById("apptitle").textContent]);
    check(`(d) language ${lang} survives a reload`, g.join() === [lang, htmlLang, title].join(), g.join());
  }
  await start(page, 0); await spot(page, "seat"); const kept = await state();
  await page.click("#langbtn"); await page.click('#langrow [data-lang="en"]');
  check("(d) changing language inside a case keeps the case, in the new language", kept === await state() && /Scene Clue|The Jade Seat/i.test(await page.getAttribute('.spot[data-id="seat"]', "aria-label")), await page.getAttribute('.spot[data-id="seat"]', "aria-label"));

  await page.click("#soundbtn"); await again();
  check("(d) sound off survives a reload", await page.evaluate(() => S.sound === false));
  await page.context().close();

  // a wrong accusation, then the other tier
  const cross = async (from, to) => {
    const p = await open(); await p.click(`[data-diff="${from}"]`); await start(p, 0); await spot(p, "gate"); await accuse(p, "tengu", "gold-dust");
    await home(p); await p.click(`[data-diff="${to}"]`); await start(p, 0); await tab(p, "accuse");
    const spent = !!(await p.$("#accspent")); await p.context().close(); return spent;
  };
  check("(d) a case lost on 地獄夜 stays lost on 地獄夜", await cross("hell", "hell"));
  check("(d) a case lost on 地獄夜 stays lost after switching to 捕快", await cross("hell", "normal"));
  check("(d) a wrong accusation on 捕快 does not use up the one of 地獄夜", !(await cross("normal", "hell")));

  const won = await open(); await won.click('[data-diff="hell"]'); await start(won, 0); await spot(won, "gate"); await accuse(won, "bakeneko", "gold-dust");
  await home(won); await start(won, 0); await tab(won, "accuse");
  check("(d) a case solved on 地獄夜 is not called lost when reopened", !(await won.$("#accspent"))); await won.context().close();

  // two tabs: the old one was open before the newer one solved a case
  const old = await open(), fresh = await visit(old.context());
  await start(fresh, 0); await spot(fresh, "gate"); await accuse(fresh, "bakeneko", "gold-dust");
  check("(d) the newer tab stored its result", !!(await saved(fresh)).caseResults.case1);
  await start(old, 1); await spot(old, "lamp");
  check("(d) an old tab does not wipe a result won in a newer one", !!(await saved(old)).caseResults.case1);
  await old.context().close();

  const stops = [];
  for (const [what, save] of Object.entries({ "not JSON": "{oops", "null": "null", "a list": "[]", "another version": '{"v":2,"solvedCount":{"case1":true}}', "wrong types": '{"v":1,"solvedCount":7,"caseResults":"x","progress":null}', "empty case": '{"v":1,"progress":{"case1":{}}}' })) {
    const n = errors.length, p = await open({ init: (s) => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem("yean-save-v1", s); localStorage.setItem("yean-lang", "xx"); localStorage.setItem("yean-diff-v1", "xx"); } }, arg: save });
    try { if (await p.evaluate(() => S.solvedCount.case1)) stops.push(what + ": was read"); await start(p, 0); await spot(p, "gate"); await accuse(p, "bakeneko", "gold-dust"); if ((await saved(p)).caseResults.case1.total !== 75 || await p.evaluate(() => S.lang !== "zh" || S.diff !== "normal")) stops.push(what + ": wrong state"); } catch (e) { stops.push(what + ": " + String(e).slice(0, 120)); }
    if (errors.length > n) stops.push(what + ": page error"); await p.context().close();
  }
  check("(d) a damaged save, language or difficulty never stops a case", !stops.length, stops.join(" | "));
  const p = await open({ init: () => { Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }); } });
  await start(p, 0); await spot(p, "gate"); await accuse(p, "bakeneko", "gold-dust");
  check("(d) with storage blocked a case can still be solved", await p.evaluate(() => S.result.solved)); await p.context().close();
});

await run("(e) board and ceremony", async () => {
  const page = await open({ motion: true });
  await page.waitForFunction(() => !document.getElementById("intro"));
  check("(f) the intro lifts by itself", true);
  await start(page, 0); await page.waitForFunction(() => S.screen === "case" && document.getElementById("wipe").className === "");
  await spot(page, "gate"); await spot(page, "well"); await tab(page, "board");
  const pins = () => page.evaluate(() => JSON.stringify(S.pins));
  await pin(page, "gold-dust", "tengu"); const a = await pins(); await pin(page, "gold-dust", "bakeneko"); const b = await pins();
  check("(e) a clue is pinned, and pinning it again moves it", a === '{"gold-dust":"tengu"}' && b === '{"gold-dust":"bakeneko"}', a + b);
  await page.click('[data-act="unpin"][data-id="gold-dust"]'); check("(e) a tap on a pinned clue takes it off, on disk too", await pins() === "{}" && !Object.keys((await saved(page)).progress.case1.pins).length);
  await page.click('[data-act="pickclue"][data-id="paw-prints"]'); await page.click('[data-act="pickclue"][data-id="paw-prints"]'); await page.click('[data-act="boardsel"][data-id="oni"]');
  check("(e) a second tap puts a picked clue back", await pins() === "{}");
  await pin(page, "gold-dust", "bakeneko"); await tab(page, "accuse");
  check("(e) no charge without a suspect and a clue", await page.isDisabled('[data-act="accuse"]'));
  await accuse(page, "bakeneko", "gold-dust"); await page.waitForFunction(() => S.ceremonyDone && !document.querySelector(".srow.pre")); await page.waitForTimeout(700); const watched = await shown(page);
  await page.click('[data-act="home"]'); await start(page, 0); await page.waitForFunction(() => S.screen === "case" && document.getElementById("wipe").className === "");
  await accuse(page, "bakeneko", "gold-dust"); const early = await page.evaluate(() => S.ceremonyDone); await page.click('[data-act="skipcer"]'); const skipped = await shown(page);
  check("(e) the ceremony ends on the real numbers, watched or skipped", !early && watched.total === "100 / 100" && JSON.stringify(watched) === JSON.stringify(skipped), JSON.stringify([early, watched, skipped]));
  await page.context().close();

  const twice = await open(); await start(twice, 0); await spot(twice, "gate"); await tab(twice, "accuse");
  await twice.click('[data-act="accusewho"][data-id="tengu"]'); await twice.click('[data-act="accuseclue"][data-id="gold-dust"]');
  await twice.focus('[data-act="accuse"]'); await twice.keyboard.press("Enter"); await twice.keyboard.press("Enter"); await twice.waitForTimeout(600);
  check("(e) Enter twice on the charge judges once", await twice.evaluate(() => S.screen === "verdict" && S.accused === 1)); await twice.context().close();
});

await run("(f) sound and motion", async () => {
  const count = () => { window.beeps = 0; const real = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { window.beeps++; return real.call(this); }; };
  let page = await open({ init: count });
  await start(page, 0); const on = await page.evaluate(() => window.beeps);
  await page.click("#soundbtn"); await page.evaluate(() => { window.beeps = 0; }); await spot(page, "gate"); await accuse(page, "bakeneko", "gold-dust"); const off = await page.evaluate(() => window.beeps);
  check("(f) taps sound with sound on; nothing sounds with it off", on > 0 && off === 0, `on ${on}, off ${off}`); await page.context().close();
  page = await open({ init: () => { delete window.AudioContext; delete window.webkitAudioContext; } });
  await start(page, 0); await spot(page, "gate"); check("(f) a browser without audio plays on", await page.evaluate(() => typeof AudioContext === "undefined" && !!S.collected["gold-dust"])); await page.context().close();
  page = await open(); check("(f) reduced motion: no intro", !(await page.$("#intro"))); await page.click('[data-act="open"][data-i="0"]');
  check("(f) reduced motion: the case opens at once, no lamp wipe", await page.evaluate(() => S.screen === "case" && !document.getElementById("wipe").className));
  check("(f) without the settings lib, language and sound stay in reach", await page.isVisible("#langbtn") && await page.isVisible("#soundbtn"));
  await page.fill("#dawnRedeemInput", "WRONG"); await page.click("#dawnRedeemBtn");
  check("(f) a wrong redeem code unlocks nothing and says so", await page.evaluate(() => localStorage.getItem("dawn-tester-unlock") === null && !!document.querySelector("#dawnRedeemMsg.bad"))); await page.context().close();
});

await run("(g) printed text", async () => {
  const LANGS = ["zh", "en", "ja", "ko"], page = await open(), nums = (s) => (s.match(/\d+/g) || []).map(Number);
  const sheet = () => page.evaluate(() => document.getElementById("sheetbody").innerText), lang = async (l) => { await page.click("#langbtn"); await page.click(`#langrow [data-lang="${l}"]`); };
  const D = await page.evaluate(() => DIFFS), off = [], notFree = [];
  for (const l of LANGS) {
    await lang(l); await page.click('[data-act="guide"]'); const text = await sheet(), t = await page.evaluate(() => ({ rule: u("r4"), note: u("diffNote"), hint: u("askHint"), spent: u("accSpent"), tiers: DIFF_ORDER.map(diffWords) })); await page.click("#sheetclose");
    if (nums(t.rule).join() !== "60,25,15" || !text.includes(t.rule)) off.push(`${l} rule: ${t.rule}`);
    if (nums(t.note.replace("1問ごと", "")).join() !== [D.hell.freeAsks, D.hell.askCost].join() || !text.includes(t.note)) off.push(`${l} note: ${t.note}`);
    const once = { zh: "只容一次", en: "one accusation", ja: "一度きり", ko: "단 한 번" }[l];
    if (D.hell.accusations !== 1 || ![t.note, t.spent].every((x) => x.toLowerCase().includes(once))) off.push(`${l}: one accusation is not said`);
    Object.values(D).forEach((d, i) => { if (nums(t.tiers[i]).join() !== [d.freeAsks, d.askCost, ...(d.accusations ? [d.accusations] : [])].join() || !text.includes(t.tiers[i])) off.push(`${l} tier: ${t.tiers[i]}`); });
    if (!{ zh: /免費/, en: /free|beyond|extra/i, ja: /無料/, ko: /무료/ }[l].test(t.hint)) notFree.push(l);
  }
  check("(g) the guide prints the numbers the game uses, in four languages", !off.length, off.join(" | "));
  check("(g) the guide says the first questions are free, in four languages", !notFree.length, notFree.join());
  await lang("zh");

  // every question of case 1 by taps: the price on the button is what the score then loses
  const wrong = [], clean = async () => { await page.evaluate(() => localStorage.removeItem("yean-save-v1")); await page.reload(); };
  const eff = () => page.evaluate(() => { const a = S.accused, e = judge().effScore; S.accused = a; S.result = null; return e; });
  for (const diff of Object.keys(D)) {
    await clean(); await page.click(`[data-diff="${diff}"]`); await start(page, 0);
    const qs = await page.evaluate(() => Object.entries(cur().interviews).flatMap(([s, q]) => q.map((_, i) => [s, i]))); let n = 0;
    for (const [who, q] of qs) {
      const before = await eff(); await page.click(`[data-act="focus"][data-id="${who}"]`); await page.click(`.qbtn[data-q="${q}"]`);
      const label = (await page.textContent('#sheet [data-act="ask"]')).trim(), free = D[diff].freeAsks - n; await page.click('#sheet [data-act="ask"]'); await page.click("#sheetclose"); n++;
      const lost = before - await eff(), says = free > 0 ? /免費問 (\d+)$/.exec(label) : /−(\d+)$/.exec(label);
      if (!says || +says[1] !== (free > 0 ? free : D[diff].askCost) || lost !== (free > 0 ? 0 : Math.min(before, D[diff].askCost))) wrong.push(`${diff} question ${n}: "${label}", lost ${lost}`);
    }
    if (n <= D[diff].freeAsks) wrong.push(`${diff}: only ${n} questions, never past the free ones`);
  }
  check("(g) the price on a question is what it costs, on three tiers", !wrong.length, wrong.slice(0, 4).join(" | "));

  await clean(); await page.click('[data-diff="normal"]');
  await start(page, 0); await spot(page, "gate"); await spot(page, "well"); await tab(page, "board"); await pin(page, "gold-dust", "bakeneko"); await pin(page, "paw-prints", "tengu");
  await accuse(page, "bakeneko", "gold-dust"); await page.click('[data-act="verdictinfo"]');
  const text = await sheet(), r = await page.evaluate(() => S.result);
  const want = [`${r.caseScore} / 60`, `${r.boardScore} / 25`, `${r.correctPins}/2`, `${r.effScore} / 15`, `${r.total} / 100`];
  check("(g) the verdict sheet prints the score the board shows", r.boardScore < 25 && want.every((w) => text.includes(w)) && (await shown(page)).total === `${r.total} / 100`, want.join(", ") + " in " + text);
  await page.context().close();
});

await run("(h) cut short", async () => {
  const lifted = (p) => p.waitForFunction(() => !document.getElementById("intro")), settled = (p) => p.waitForFunction(() => S.screen === "case" && document.getElementById("wipe").className === "");
  const ready = async (diff, who) => { const p = await open({ motion: true }); await lifted(p); await p.click(`[data-diff="${diff}"]`); await start(p, 0); await settled(p); await spot(p, "gate"); await tab(p, "accuse"); await p.click(`[data-act="accusewho"][data-id="${who}"]`); await p.click('[data-act="accuseclue"][data-id="gold-dust"]'); return p; };
  const charge = async (p) => { await p.click('[data-act="accuse"]'); await p.waitForFunction(() => document.getElementById("drama").className !== ""); };
  const inCeremony = async (p) => { await p.waitForFunction(() => S.screen === "verdict"); return p.evaluate(() => !S.ceremonyDone); };
  // the scene lies over the control; its own click handler is what a key press reaches
  const toEnglish = (p) => p.evaluate(() => document.querySelector('#langrow [data-lang="en"]').click());

  let p = await open({ motion: true }); await lifted(p);
  await p.evaluate(() => { for (const s of ['[data-act="open"][data-i="0"]', '[data-act="open"][data-i="1"]', '#langrow [data-lang="en"]']) document.querySelector(s).click(); });
  await settled(p); await p.waitForTimeout(700);
  check("(h) two cases tapped and the language changed during the lamp wipe: the last one opens, in English", await p.evaluate(() => S.caseIdx === 1 && S.liveCaseId === "case2" && !document.getElementById("wipe").className && document.querySelector(".casebtn").getAttribute("aria-label").includes(CASES[1].title.en))); await p.context().close();

  p = await ready("hell", "tengu"); await charge(p); await p.reload(); await lifted(p); const c = (await saved(p)).progress.case1; await start(p, 0); await settled(p); await tab(p, "accuse");
  check("(h) a reload during the accusation: none spent, the clue kept, the case can still be charged", c.accused === 0 && !!c.collected["gold-dust"] && !(await p.$("#accspent")), JSON.stringify(c)); await p.context().close();

  p = await ready("normal", "bakeneko"); await charge(p); await toEnglish(p); await p.waitForFunction(() => S.screen === "verdict" && S.ceremonyDone);
  check("(h) a language change during the accusation: one verdict, in English", await p.evaluate(() => S.accused === 1 && S.result.solved && !document.getElementById("drama").className && document.querySelector(".stamp").getAttribute("aria-label").startsWith(UI.verdictSolved.en))); await p.context().close();

  p = await ready("normal", "bakeneko"); await charge(p); let early = await inCeremony(p); await p.waitForTimeout(700); early = early && await p.evaluate(() => !S.ceremonyDone); await toEnglish(p);
  await p.waitForFunction(() => S.ceremonyDone); await p.waitForTimeout(300); const v = await shown(p);
  check("(h) a language change during the ceremony: it still ends on the real numbers, judged once", early && v.total === "75 / 100" && v.grade === "A" && v.rows.join() === "60 / 60,0 / 25,15 / 15" && await p.evaluate(() => S.accused === 1 && !document.querySelector(".srow.pre")), JSON.stringify([early, v])); await p.context().close();

  p = await ready("hell", "bakeneko"); await charge(p); early = await inCeremony(p); await p.reload(); const kept = await saved(p);
  check("(h) a reload during the ceremony: the solved case is already stored", early && kept.solvedCount.case1 === true && kept.caseResults.case1.total === 75, JSON.stringify([early, kept.caseResults])); await p.context().close();

  p = await ready("normal", "bakeneko"); await charge(p); early = await inCeremony(p); await p.click('[data-act="home"]'); await p.waitForTimeout(3200);
  check("(h) leaving during the ceremony: the case list stays, nothing lands on it late", early && await p.evaluate(() => S.screen === "home" && !document.getElementById("impact").classList.contains("show") && !!document.querySelector(".casecard"))); await p.context().close();
});

check("no page errors", !errors.length, [...new Set(errors)].join(" | "));
for (const k of Object.keys(KNOWN)) if (!seen.has(k)) { fails.push(k); console.log(`FAIL ${k} — on KNOWN but never checked`); }
await browser.close(); server.close();
console.log(fails.length ? `\ngame-core FAILED: ${fails.length} check(s)` : `\ngame-core ok (${engine}, ${host})`);
process.exit(fails.length ? 1 : 0);
