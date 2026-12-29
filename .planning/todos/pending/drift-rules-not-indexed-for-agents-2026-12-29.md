# Rules are hard to find for an agent

Severity: low. Source: `.planning/audits/drift-2026-12-29.md` D10, checked at `2fecdea`.

## Evidence
No `CLAUDE.md` or `AGENTS.md`; `.planning/rulings.md:3` promises one line per ruling and has one.

## Do
Add a short `CLAUDE.md` that points to the README rules, the suite command, the fact that a push to `main` deploys, and `.planning/rulings.md`. Add ruling lines for the icon law, one button source, and focus lock with difficulty, each with its test.
