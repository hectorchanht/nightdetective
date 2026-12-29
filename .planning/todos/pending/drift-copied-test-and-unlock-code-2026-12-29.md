# Copied test code and a copied unlock block

Severity: low. Source: `.planning/audits/drift-2026-12-29.md` D09, checked at `2fecdea`.

## Evidence
dup-sweep: clones 4, duplicatedLines 29, all in `tests/`. Copies shared with goldenseam, starbreaker, beastbrawl and pactbound are listed in the audit.

## Do
Here: move the static server, option parser and check helper into one `tests/lib` file. Fleet: propose the favicon, indexing and screen-first checks for `@dawn-studio/test-kit`, and the DAWN TESTER UNLOCK block for the Dawn Game Settings lib; those are changes in other repos. The sweep must then report fewer than 4 clones.
