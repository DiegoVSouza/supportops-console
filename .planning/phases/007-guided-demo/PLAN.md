# Plan

allowed_write_paths: src/App.tsx, src/components/Layout.tsx, src/components/FlowChart.tsx, src/pages/**, src/demoSession.ts, src/flow.ts, src/taskText.ts, src/styles/office.css, src/useRoute.ts, docs/harness/decisions.md, .planning/phases/007-guided-demo/**, e2e-offline/**, e2e/console.spec.ts, scripts/e2e.py, artifacts/evidence/guided-demo-007/**

1. Add browser coverage for a single demo session following both destinations at 360 and 1000 px.
2. Implement the guided example, durable ticket handoff, review feedback and progressive disclosure using existing primitives.
3. Run the fake-mode full gate and inspect desktop and mobile evidence. Stop if approval state and effect state diverge in the UI.
