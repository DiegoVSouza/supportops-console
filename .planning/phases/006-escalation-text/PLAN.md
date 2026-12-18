# Plan

allowed_write_paths: src/taskText.ts, src/pages/DemoRunner.tsx, src/pages/DemoRunner.test.tsx, src/pages/TicketPage.tsx, .planning/phases/006-escalation-text/, artifacts/evidence/escalation-006/

1. Move TASK_ERRORS and describeTaskError to `src/taskText.ts`; add `escalationNote`.
2. Use them in DemoRunner and TicketPage; test escalated and failed runs in DemoRunner.
3. check_full; deploy supportops-lab-web; live run of the examples (owner go 2026-12-18).

## Follow-up — human approval on Fly

1. Inspect pending approval IDs, requester, amount and demo ticket identity.
2. Confirm the reviewed demo requests in the console as `approver-a` and
   re-read their persisted state. Keep the existing authorization leases.
3. If needed, validate a fresh manual-only demo refund through the requester,
   approver and worker. Save console and task evidence and run `check_full`.
