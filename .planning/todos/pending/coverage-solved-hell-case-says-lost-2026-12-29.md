# A case solved on 地獄夜 is called lost when reopened

Severity: medium. Source: `.planning/audits/coverage-2026-12-29.md`, checked at `ea6b127`.

## Evidence
`judge()` counts the winning accusation too (`S.accused`, `index.html:1264`), and it is saved. Solve a case on 地獄夜, go to the list, reopen it, open the Accuse tab: 「地獄夜只容一次指認——此案已失。重查此案，由頭再來。」 The stored result is right; only the open case is wrong.

## Do
Count only wrong accusations, or show a solved case as solved. Same code as `drift-hell-night-limit-can-be-bypassed-2026-12-29.md`: fix together. Then take the line off `KNOWN` in `tests/game-core.mjs`.
