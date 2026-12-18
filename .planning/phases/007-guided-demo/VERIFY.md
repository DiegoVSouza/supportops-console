# Verification

Status: PASS in local fake mode.

| Check | Evidence |
|---|---|
| One signed-in account, two destinations, one case through analysis, review and recorded refund at 360 and 1000 px. Keyboard navigation, no horizontal overflow and axe contrast passed. | `artifacts/evidence/guided-demo-007/check-full.txt`, `check-full-exit-code.txt`, and the viewport screenshots |
| The browser follows a real Keycloak session and the local API and worker to the simulated refund. | `artifacts/evidence/guided-demo-007/local-keycloak-journey.txt`, `local-keycloak-journey-exit-code.txt` |
| An expired approval reports the lapse and links back to the case. | `src/pages/ApprovalsPage.test.tsx` |

Commands from P06 were `python scripts/check_full.py` and
`python scripts/e2e.py --grep "guided demo finishes a refund"` with
`COMPOSE_PROJECT_NAME=supportops-guided-demo` for the live local services.
The first full gate caught an unintended empty-state change for ordinary
accounts. The original message was restored before the passing verification.

Hosted rollout is pending. The console expects the isolated Keycloak account
and the matching P05 release before the public portfolio advertises the login.
