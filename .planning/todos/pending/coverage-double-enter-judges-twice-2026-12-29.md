# Enter twice on the charge judges it twice

Severity: low. Source: `.planning/audits/coverage-2026-12-29.md`, checked at `ea6b127`.

## Evidence
The accuse button keeps the focus while the accusation scene covers it, so a second Enter starts a second scene (`case "accuse"`, `index.html:1503`): `judge()` runs twice, `S.accused` is 2 and the verdict is drawn twice. Touch is safe, the scene covers the button.

## Do
Ignore the charge while a scene is running. Then take the line off `KNOWN` in `tests/game-core.mjs`.
