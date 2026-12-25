# Night Detective

**JadeFall series (玉降系列)** — Night Detective is one entry in the JadeFall series (series name first, game name after: `JadeFall 系列 — 夜案 Night Detective`). Shared canon, core monsters/elements, art bible and pixel-fx live at series level, not in this repo.

Live site files for https://nightdetective.dawnstudio.app/ — this repo is the deploy source.

**Pipeline (since 2026-11-30, G1):** Cloudflare Pages is git-connected to this repo; every push to `main` auto-deploys. To ship a new build: export the artifact, write the files into the local dist mirror, then push with

    ~/workspace/venvs/deploy/bin/python ~/workspace/game-sites/gh-push-dist.py nightdetective <dist-dir> "<message>"

Do NOT direct-upload this project (pages-deploy-dir.py is rejected on git-connected projects).
Baseline commit = byte-identical snapshot of the live site on 2026-11-30.

**Pins (GAME FOCUS LOCK + difficulty doctrine, 2026-12-07):** `cd tests && npm ci && node focus-lock.mjs` (local build) or `node focus-lock.mjs --url https://nightdetective.dawnstudio.app/` (live). Fails if the shared lock toggle goes missing / stops swapping its icon, if anything moves or flashes over the board mid-round, if a round start stops locking, or if 地獄夜 stops changing its numbers (`DIFFS` in index.html is the one table).

**Icon law (Hector 2026-12-24, conv-1771):** a surface shows signs and numbers only; the words of a sign are its `aria-label`, and the text of a case is printed only in the detail sheet (`openSheet`).
- Signs come from the shared [Dawn Glyph Lib](https://dawnstudio.app/lib/dawn-glyph/v1/dawn-glyph.js) through `sg(id, size, words)`; add a missing sign there first, then raise `?v=`. If the lib does not load, the words are shown instead.
- A new case, scene, clue or question needs `g:"<glyph id>"` next to its text. The three questions of one suspect need three different signs.
- A question is read first (`readq`, free); the button in its sheet asks it (`ask`, costs efficiency). Hold a clue to read it.
- While a case is still open, a wrong verdict shows the accused, never the culprit.
- The one text kept on a surface besides the title is the rank letter S–D (`#gradeseal`, `data-design-lint="skip"`): it is a mark, not a word.

Pins: `cd tests && npm test` (`icon-law.mjs`: every surface, four languages, three phone sizes; add `--url https://nightdetective.dawnstudio.app/` for the live site).
