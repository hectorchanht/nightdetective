# An old tab wipes progress made in a newer one

Severity: medium. Source: `.planning/audits/coverage-2026-12-29.md`, checked at `ea6b127`.

## Evidence
`loadGame()` runs once at page load; `saveGame()` (`index.html:737`) writes that tab's whole in-memory save. Two tabs open; solve case 1 in the second; examine one scene in the first: `caseResults.case1` is gone from storage.

## Do
Read the stored save again before a write and merge it: keep solved cases and the higher score, write only the open case's progress. Then take the line off `KNOWN` in `tests/game-core.mjs`.
