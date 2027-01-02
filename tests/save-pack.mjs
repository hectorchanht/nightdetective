// Night Detective — case files are kept by the shared Dawn Save, and the starter pack gives what its card prints.
//   node tests/save-pack.mjs [--file other.html | --url https://nightdetective.dawnstudio.app/]
// Fails if broken:
//   (a) cases solved in the old build (yean-save-v1) are lost, or the old key changes;
//   (b) a case is not the same after a reload, or a damaged save stops the game or resets it without a word;
//   (c) the card shows before the first case is solved, gives something without the tester unlock, gives other numbers than
//       it prints, comes back after a reload, or can be bought twice; the card does not fit 320px;
//   (d) a clue ticket names the wrong suspect, is charged twice for one clue, or is offered with none left.
import path from "node:path";
import { chromium } from "playwright";

const opt = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const file = path.resolve(opt("--file") || new URL("../index.html", import.meta.url).pathname), url = opt("--url") || "http://nightdetective.test/";
const KEY = "nightdetective.save", OLD = "yean-save-v1";
const old = { v: 1, solvedCount: { case1: true }, caseResults: { case1: { grade: "A", total: 88, caseScore: 60, boardScore: 18, effScore: 10, solved: true, diff: "hard" } },
  progress: { case1: { collected: { "gold-dust": true, "paw-prints": true }, asked: { "0:tengu:0": true }, examined: { "0:gate": true }, pins: { "gold-dust": "bakeneko" }, accused: 1 } } };
let bad = 0;
const check = (name, ok, got) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " — " + JSON.stringify(got)}`); if (!ok) bad++; };
const same = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), { got, want });
const browser = await chromium.launch(), booted = (page) => page.waitForFunction(() => document.querySelector("#dgsSheet #dawnPack") && document.querySelector(".playbtn svg"));
async function open(seed, init) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  await ctx.route(/cloudflareinsights|posthog|fonts\./, (r) => r.abort());
  await ctx.route("http://nightdetective.test/**", (r) => new URL(r.request().url()).pathname === "/" ? r.fulfill({ path: file, contentType: "text/html" }) : r.fulfill({ status: 404 }));
  await ctx.addInitScript((kv) => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const k in kv) localStorage.setItem(k, kv[k]); } }, seed);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(), errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(url); await booted(page);
  return { page, errors, done: () => ctx.close() };
}
const kept = (page) => page.evaluate(() => ({ solvedCount: S.solvedCount, caseResults: S.caseResults, progress: S.progress }));
const { v, ...want } = old;
await Promise.all([
  (async () => {
    const { page, errors, done } = await open({ [OLD]: JSON.stringify(old) });
    same("(a) the old case file moves over", await kept(page), want);
    check("(a) the old key is unchanged", await page.evaluate((k) => localStorage.getItem(k), OLD) === JSON.stringify(old));
    check("(b) a healthy save shows no notice", !(await page.evaluate(() => sheetOpen())));
    await page.tap('[data-act="open"][data-i="0"]'); await page.waitForSelector(".qbtn");
    await page.evaluate(() => { S.pins["paw-prints"] = "bakeneko"; saveGame(); }); await page.reload(); await booted(page);
    const newer = structuredClone(want); newer.progress.case1.pins["paw-prints"] = "bakeneko";
    same("(b) a reload keeps the newer case file, not the old one", await kept(page), newer);
    // (c)
    await page.waitForSelector("#dgsSheet #dawnPack button", { state: "attached" }); await page.tap("#dgsGear");
    const card = await page.evaluate(() => { const b = document.querySelector("#dawnPack button"), r = b.getBoundingClientRect(), s = document.getElementById("dgsSheet");
      return { h: r.height, wide: s.scrollWidth <= s.clientWidth, list: [...document.querySelectorAll("#dawnPack li")].map((l) => l.innerText.replace(/\s+/g, "")) }; });
    check("(c) the card fits 320px with a 44px button", card.h >= 44 && card.wide, card);
    same("(c) the card prints the two items", card.list, ["線索券×3", "夜巡者玉燈×1"]);
    await page.tap("#dawnPack button");
    check("(c) no unlock: nothing given, and the card says so", await page.evaluate(() => S.tickets === 0 && !S.pack) && /付款未開通/.test(await page.innerText("#dawnPack [role=status]")));
    await page.evaluate(() => localStorage.setItem("dawn-tester-unlock", "1")); await page.tap("#dawnPack button");
    check("(c) unlocked: three tickets and the lantern, the card is gone", await page.evaluate(() => S.tickets === 3 && document.body.classList.contains("nightwatch")) && !(await page.$("#dawnPack button")));
    await page.reload(); await booted(page); await page.waitForTimeout(1000);
    check("(c) after a reload: still owned, not for sale, tickets kept", !(await page.$("#dawnPack button")) && await page.evaluate(() => S.pack && S.tickets === 3));
    // (d)
    await page.tap('[data-act="open"][data-i="0"]'); await page.waitForSelector(".qbtn"); await page.evaluate(() => openClue("gold-dust"));
    await page.tap('[data-act="ticket"]');
    const told = await page.evaluate(() => ({ text: document.getElementById("told").innerText.trim(), name: ROSTER[cur().clues["gold-dust"].about].name.zh, left: S.tickets, again: !!document.querySelector('[data-act="ticket"]') }));
    check("(d) a ticket names the right suspect and is charged once", told.text.endsWith(told.name) && told.left === 2 && !told.again, told);
    const after = await page.evaluate(() => { useTicket("gold-dust"); const twice = S.tickets; resetCase(0, true); S.collected = { "gold-dust": true, "paw-prints": true }; openClue("gold-dust"); const kept = !!document.getElementById("told"); S.tickets = 0; openClue("paw-prints"); return { twice, kept, none: !document.querySelector('[data-act="ticket"]') }; });
    same("(d) never charged twice, kept on a retry, not offered with none left", after, { twice: 2, kept: true, none: true });
    check("no page errors", !errors.length, errors); await done();
  })(),
  (async () => {
    const { page, done } = await open({}); await page.waitForTimeout(1000);
    check("(c) before the first solved case there is no pack", !(await page.$("#dawnPack button"))); await done();
  })(),
  (async () => {
    const { page, errors, done } = await open({ [KEY]: "{broken", [KEY + ".bak"]: JSON.stringify({ v: 1, data: want }) });
    same("(b) a damaged save falls back to the backup", await kept(page), want);
    check("(b) and says so", /備份/.test(await page.innerText("#sheetbody"))); check("no page errors", !errors.length, errors); await done();
  })(),
  (async () => {
    const { page, errors, done } = await open({}, () => { for (const k of ["getItem", "setItem"]) Storage.prototype[k] = () => { throw new Error("blocked"); }; });
    check("(b) blocked storage is said out loud", /儲唔到/.test(await page.innerText("#sheetbody")));
    await page.tap("#sheetclose"); await page.tap('[data-act="open"][data-i="0"]');
    check("(b) blocked storage: a case still opens", !!(await page.waitForSelector(".qbtn")));
    await page.evaluate(() => { window.dawnTesterUnlocked = () => true; S.solvedCount.case1 = true; }); await page.waitForSelector("#dawnPack button", { state: "attached" });
    same("(c) a pack that cannot be saved is not given", await page.evaluate(() => { document.querySelector("#dawnPack button").click(); return [S.tickets, S.pack]; }), [0, false]);
    check("no page errors", !errors.length, errors); await done();
  })(),
]).catch((e) => check("suite ran", false, String(e.stack || e)));
await browser.close();
console.log(bad ? `save-pack FAIL (${bad})` : "save-pack ok"); process.exit(bad ? 1 : 0);
