# The README deploy command is not usable here and is not how the repo ships

Severity: medium. Source: `.planning/audits/drift-2026-12-29.md` D05, checked at `2fecdea`.

## Evidence
`README.md:9-11`, `README.en.md:9-11`. `gh-push-dist.py` is not on this Mac; agent-board `docs/runbooks/scope-gate.md:55` places it on the Muse VM.

## Do
Read the script on the VM and learn whether it deletes repo files missing from the dist folder. Then document the git route first (branch, suite, merge to `main`), and keep or drop the script route with where it runs and that risk. Change both READMEs.
