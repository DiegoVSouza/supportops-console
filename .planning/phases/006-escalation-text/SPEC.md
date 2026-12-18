# Spec — escalation and failure text on the example runner

Live test 2026-12-18: the example runner on the tickets page printed the raw code ("A análise falhou: execution_limit")
and had no wording for a run that agents hand to a person (P05 phase 040 now finishes those as `escalated: true`).

1. The example runner shows failures with `describeTaskError` (plain Portuguese plus the code), like the ticket page.
2. An escalated result shows a note instead of the model/fallback text: no-evidence says the knowledge base has no
   article; any other escalation says the agents asked for human review.
3. Task text helpers live in one module (`src/taskText.ts`) used by both pages.

## Follow-up — human approval on Fly

Use the test approver to decide the pending demo refunds authorized by the
owner. Verify the saved decisions and distinguish expired task leases from a
completed simulated refund. Verify the latter with a fresh manual refund if
the earlier demo tasks cannot resume.
