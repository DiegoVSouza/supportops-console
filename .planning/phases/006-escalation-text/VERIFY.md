# Verify

Status: PASS (2026-12-18). The deployed console passed the live agent and approver journeys.

| Check | Result | Evidence |
|---|---|---|
| Escalated note and plain failure text in the example runner | PASS | `src/pages/DemoRunner.test.tsx` "says an escalated run went to a person..." |
| Full gate: fast, build, budget, offline e2e with axe, image | exit 0 | `artifacts/evidence/escalation-006/check-full.txt`, `check-full-exit-code.txt` |
| Live agent journey on Fly | PASS: 3 examples, own ticket, analysis, refund request, feedback | `artifacts/evidence/escalation-006/live-agent-a.txt` |
| Review the existing demo queue on Fly | All 22 decisions saved as approved, leaving 0 pending. All 22 decisions reported HTTP 409 because their task leases had expired. Those tasks could not resume. | `artifacts/evidence/escalation-006/live-approver-queue.txt`, `live-approver-queue-exit-code.txt` |
| Complete a fresh manual demo refund on Fly | PASS: request 202, task `needs_approval`, decision 200, task `succeeded`, simulated refund of 1500 cents visible to requester, 0 model calls | `artifacts/evidence/escalation-006/live-approver-fresh.txt`, `live-approver-fresh-exit-code.txt` |
| Full local gate rerun for approver follow-up | exit 0, including 7 offline browser tests and image build | `artifacts/evidence/escalation-006/check-full-approver.txt`, `check-full-approver-exit-code.txt` |

The Playwright verification used isolated Chrome sessions for the two test
roles after Opera closed the isolated CDP page. It confirmed the existing
records through the console's confirmation buttons and re-read the API's
approved queue. The fresh request used the manual refund path.

Commands from the lab root were `node .tmp/p06-resume-approvals.cjs --chrome --apply`
for the existing queue and `node .tmp/p06-resume-approvals.cjs --chrome --fresh`
for the manual request. The local gate ran `python scripts/check_full.py` from P06.
