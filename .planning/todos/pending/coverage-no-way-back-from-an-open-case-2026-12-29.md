# An open case has no way back to the case list

Severity: medium, needs a design decision. Source: `.planning/audits/coverage-2026-12-29.md`, checked at `ea6b127`.

## Evidence
`data-act="home"` is drawn only by `renderVerdict()` (`index.html:1309`). In an open case neither the tab bar, the header nor the case sheet offers it, so changing case or difficulty means accusing someone or reloading the page. On 地獄夜 the accusation loses the case.

## Do
Offer the way back from the case (its sheet is one tap away and has room). Progress is already saved. Then have `tests/game-core.mjs` leave by that button instead of calling `renderHome()`.
