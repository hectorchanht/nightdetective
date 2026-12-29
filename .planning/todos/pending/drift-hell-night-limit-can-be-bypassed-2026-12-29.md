# The one-accusation limit of 地獄夜 can be switched off after losing

Severity: medium. Source: `.planning/audits/drift-2026-12-29.md` D03, checked at `2fecdea`.

## Evidence
`index.html:716` reads the difficulty selected now; the saved case holds `accused` but not its difficulty. Steps: lose on 地獄夜, go to the list, pick 捕快, reopen the case, accuse correctly: solved, 75, grade A.

## Do
Save the difficulty with the case and use it when the case is reopened, or start the case afresh when the difficulty differs. Old saves have no such field: pick a safe default. Add both directions (地獄夜 to 捕快, 捕快 to 地獄夜) to `tests/focus-lock.mjs`.
