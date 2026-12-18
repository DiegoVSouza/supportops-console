# Plan

1. `src/ui/index.tsx`: plain components with the prop names the pages already use.
2. `src/styles/office.css` replaces `src/styles/console.css` and the colagem-ui stylesheets.
3. Pages: tickets table, ticket details panel, task error text (`describeTaskError`), escalated note.
4. `npm uninstall colagem-ui`; remove `vendor/` tarball, `docs/harness/sources.lock.json`, the Dockerfile `COPY vendor`.
5. `src/rules.test.ts`: color tokens rule; no colagem-ui dependency.
6. `python scripts/check_full.py`; screenshots in `artifacts/evidence/office-look-005/`.
7. Owner go: `ops/fly/deploy.ps1 -Action Deploy -Only web`.

allowed_write_paths: `src/**`, `e2e-offline/screens.spec.ts`, `package.json`, `package-lock.json`, `Dockerfile`, `vendor/**`, `docs/harness/**`, `.planning/phases/005-office-look/**`, `artifacts/evidence/office-look-005/**`.
