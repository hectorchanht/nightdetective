# `npm test` with `--url` does not test the live site

Severity: medium. Source: `.planning/audits/drift-2026-12-29.md` D01, checked at `2fecdea`.

## Evidence
`README.md:25`, `README.en.md:25`; `tests/package.json:6`. npm gives the extra arguments only to the last of the seven chained commands.

## Do
Make one runner that passes its arguments to every browser test and runs all files even after a red one, or correct both READMEs to name the per-file commands. Also say that `npm test` runs seven files. Done when a run with `--url` shows every browser test using that address.

## Done 2026-12-29
`tests/run.mjs` is that runner; `npm test -- --url <address>` now reaches every browser test. The READMEs still omit the `--` that npm needs.
