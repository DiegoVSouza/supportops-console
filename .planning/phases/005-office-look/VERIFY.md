# Verify

Status: LOCAL PASS (2026-12-18). Fly deploy PENDING owner go.

| Check | Result | Evidence |
|---|---|---|
| Full gate: fast (lint, typecheck, contract, 46 unit), build, budget, offline e2e with axe at 360/1000, image | exit 0 | `artifacts/evidence/office-look-005/check-full.txt`, `check-full-exit-code.txt` |
| Screens (sign-in, tickets, ticket, approvals at 360 and 1000 px) | saved | `artifacts/evidence/office-look-005/*.png` |
| Failure text and code | PASS | `src/pages/TicketPage.test.tsx` "analysis failure text" |
| Real-stack e2e (`python scripts/e2e.py`) | NOT RUN (needs the stack) | — |
| Human review of the look | PENDING owner | — |
