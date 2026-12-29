# Dead effect code left by the focus lock

Severity: low. Source: `.planning/audits/drift-2026-12-29.md` D07, checked at `2fecdea`.

## Evidence
`burstFX` (`index.html:1027-1081`): 15 of 17 kinds have no caller. Also `.mono` (`index.html:46`) and the `kanji` fields (`index.html:353-369`).

## Do
Keep `gold` and `confetti`, delete the other kinds and the `fxStep` types only they use, then `.mono` and `kanji`. The suite must stay green.
