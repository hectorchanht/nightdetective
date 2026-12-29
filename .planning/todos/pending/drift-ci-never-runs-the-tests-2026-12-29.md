# CI never runs the tests, and every push to main deploys

Severity: medium. Source: `.planning/audits/drift-2026-12-29.md` D02, checked at `2fecdea`.

## Evidence
`.github/workflows/dawn-publish.yml:19-30` runs only the publish check; `README.md:9`.

## Do
Add a workflow that runs `npm ci`, installs Chromium and runs the suite on push and pull request. Cloudflare deploys `main` regardless of CI, so also decide how work reaches `main`: through a branch that must be green first.
