// Can game-core.mjs fail? Breaks one line of index.html at a time, in a temp copy, and runs game-core on it.
// Red is good. Exit 1 when a break survives or its text is no longer in index.html (then update the list).
// Not part of `npm test` (about 15 minutes). Usage: npm run break [-- <text>]   only the breaks whose text contains <text>
// New check in game-core → add the line it guards here.
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BREAKS = [
  ["caseScore = solved ? 60", "caseScore = solved ? 55"],
  ["(whoOK ? 30 : 0)", "(evOK ? 30 : 0)"],
  ["Math.round(25*correct", "Math.floor(25*correct"],
  ["asked-d.freeAsks)*d.askCost", "asked-d.freeAsks)*1"],
  ["total>=gt[1]", "total>gt[1]"],
  ['k.indexOf(S.caseIdx+":")===0', "true"],
  ["total>=prevRes.total", "true"],
  ["if(solved){\n", "if(whoOK){\n"],
  ["accused:S.accused||0\n", "accused:0\n"],
  ["pins:saveClone(S.pins),", "pins:{},"],
  ["if(fresh) saveGame();", ""],
  ["d.v!==1", "false"],
  ['localStorage.setItem("yean-lang", S.lang);', ""],
  ["if(!S.sound) return;", ""],
  ["intro.remove(); return; }", "return; }"],
  ["setTimeout(lift, 1500);", ""],
  ['el.textContent=el.getAttribute("data-to")', 'el.textContent="0"'],
  ["S.caseIdx+1 < CASES.length", "S.caseIdx < CASES.length"],
  ['decisive:"feather-wick"', 'decisive:"fox-ash"'],
  ['v==="DAWN222"', "v"],
  ['clue:"lost-fan"', 'clue:"oni-palm"'],
  ['delete S.pins[t.getAttribute("data-id")]; sndTap(); saveGame();', 'delete S.pins[t.getAttribute("data-id")]; sndTap();'],
  ['(ready?"":" disabled")', '""'],
  ["function fxReduced(){ return !!", "function fxReduced(){ return !"],
  ["結案 60 + 釘板 25", "結案 50 + 釘板 35"],
  ["−3 per extra question", "−2 per extra question"],
  ['u("diffFree")+" "+d.freeAsks', 'u("diffFree")+" "+d.askCost'],
  ["free=d.freeAsks-countAsked();", "free=d.freeAsks-countAsked()-1;"],
  ["'−'+d.askCost)+'</button>'", "'−1')+'</button>'"],
  ["' '+r.boardScore+' / 25（'", "' '+r.correctPins+' / 25（'"],
  ["resetCase(i); renderCase(); roundStart(); w.className", "resetCase(0); renderCase(); roundStart(); w.className"],
  ['case "accuse": runDrama(', 'case "accuse": S.accused++; saveGame(); runDrama('],
  ["else if(S.screen===\"verdict\") renderVerdict();", "else if(S.screen===\"verdict\"){ judge(); renderVerdict(); }"],
  ['document.getElementById("gradeseal"); if(!g) return;', 'document.getElementById("gradeseal");'],
  ["if(FL || !window.DawnFocusLock) return FL;", "if(FL) return FL;\n      DawnFocusLock.mount;"],
];
const here = path.dirname(fileURLToPath(import.meta.url)), html = fs.readFileSync(path.join(here, "..", "index.html"), "utf8");
const todo = BREAKS.filter(([find]) => !process.argv[2] || find.includes(process.argv[2]));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nightdetective-break-"));
let next = 0, bad = todo.length ? 0 : 1;
const worker = async () => {
  while (next < todo.length) {
    const n = next++, [find, put] = todo[n], file = path.join(tmp, n + ".html"), what = JSON.stringify(find);
    if (!html.includes(find)) { bad++; console.log("NOT FOUND " + what); continue; }
    fs.writeFileSync(file, html.replace(find, () => put));
    const [red, out] = await new Promise((r) => execFile(process.execPath, [path.join(here, "game-core.mjs"), "--file", file], (e, so) => r([!!e, so])));
    if (!red) bad++;
    console.log(red ? `red       ${what} <- ${(out.match(/^FAIL (.{0,70})/m) || [])[1]}` : "SURVIVED  " + what);
  }
};
try { await Promise.all([worker(), worker(), worker()]); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`${todo.length - bad} of ${todo.length} breaks caught`);
process.exit(bad ? 1 : 0);
