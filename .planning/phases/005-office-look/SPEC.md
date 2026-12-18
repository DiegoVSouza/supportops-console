# Specification

Owner, 2026-12-18: "o design nao precisa ser igual ao portifolio, prefiro que seja mais simples para facil entendimento, algo mais escritorio mesmo". Same message: the ticket analysis shows a bare failure code.

## Acceptance

1. The console drops colagem-ui (the portfolio's design system): no dependency, no vendored tarball, no fonts.
2. Plain office look: system font, light grey page, white panels with grey borders, one blue accent, status badges, tables for lists. All colors are tokens in `src/styles/office.css`; no other source writes a color (rule test, replaces the DS-001 colagem-ui rule).
3. The tickets list is a table (subject, customer, status, opened at). The ticket page shows a details panel, then analysis, refund and rating.
4. A failed analysis names its cause in Portuguese with the code in brackets; an escalated result (P05 phase 039 `escalated: true`) says a person takes it.
5. Unchanged behavior: roles, routes, API contract, labels the e2e suites use. Axe with contrast passes at 360 and 1000 px; no horizontal overflow; budget; container image builds.
