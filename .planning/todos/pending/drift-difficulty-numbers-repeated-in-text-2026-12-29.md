# The difficulty numbers live in more than one place

Severity: low. Source: `.planning/audits/drift-2026-12-29.md` D06, checked at `2fecdea`.

## Evidence
`diffNote` and `accSpent` (`index.html:674,676`) repeat values from `DIFFS` (`index.html:684`). The comment above the table lists too few readers.

## Do
Build the text from `DIFFS`, or add a test that compares them in four languages. Correct the comment.
