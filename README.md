# Night Detective

**JadeFall series (玉降系列)** — Night Detective is one entry in the JadeFall series (series name first, game name after: `JadeFall 系列 — 夜案 Night Detective`). Shared canon, core monsters/elements, art bible and pixel-fx live at series level, not in this repo.

Live site files for https://nightdetective.dawnstudio.app/ — this repo is the deploy source.

**Pipeline (since 2026-11-30, G1):** Cloudflare Pages is git-connected to this repo; every push to `main` auto-deploys. To ship a new build: export the artifact, write the files into the local dist mirror, then push with

    ~/workspace/venvs/deploy/bin/python ~/workspace/game-sites/gh-push-dist.py nightdetective <dist-dir> "<message>"

Do NOT direct-upload this project (pages-deploy-dir.py is rejected on git-connected projects).
Baseline commit = byte-identical snapshot of the live site on 2026-11-30.

**Pins (GAME FOCUS LOCK + difficulty doctrine, 2026-12-07):** `cd tests && npm ci && node focus-lock.mjs` (local build) or `node focus-lock.mjs --url https://nightdetective.dawnstudio.app/` (live). Fails if the shared lock toggle goes missing / stops swapping its icon, if anything moves or flashes over the board mid-round, if a round start stops locking, or if 地獄夜 stops changing its numbers (`DIFFS` in index.html is the one table).
