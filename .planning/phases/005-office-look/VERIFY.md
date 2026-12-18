# Verify

Status: PASS (2026-12-18). Deployed to Fly after the owner go; look accepted by the owner.

| Check | Result | Evidence |
|---|---|---|
| Full gate: fast (lint, typecheck, contract, 46 unit), build, budget, offline e2e with axe at 360/1000, image | exit 0 | `artifacts/evidence/office-look-005/check-full.txt`, `check-full-exit-code.txt` |
| Screens (sign-in, tickets, ticket, approvals at 360 and 1000 px) | saved | `artifacts/evidence/office-look-005/*.png` |
| Failure text and code | PASS | `src/pages/TicketPage.test.tsx` "analysis failure text" |
| Real-stack e2e (`python scripts/e2e.py`) | NOT RUN (needs the stack) | — |
| Fly deploy (owner go 2026-12-18) | supportops-lab-web live; served CSS carries the office tokens; `/api/healthz` 200 through the proxy | lab `artifacts/evidence/fly/deploy-p05-web-20261218.txt` |
| Human review of the look | OK by owner 2026-12-18 ("pode colocar como ok em todas") | this session |
