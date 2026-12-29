# Sound off is forgotten on reload

Severity: low. Source: `.planning/audits/drift-2026-12-29.md` D08, checked at `2fecdea`.

## Evidence
`index.html:706` starts with sound on; the toggle at `index.html:1540` saves nothing.

## Do
Save it like the language (`yean-lang`), read it at start, and set the button state from it. Add a reload check to `tests/screen-first.mjs`.
