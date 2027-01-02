# Tableau administrateur paiements – Implementation Plan
**Goal:** Read-only pilot payment reconciliation dashboard.
**Architecture:** admin-only SQL with canonical per-booking status, finite filters/page/ref and safe projection; server page and responsive cards.
**Tech stack:** PostgreSQL, TypeScript, Next.js/Vitest.
**Spec:** docs/superpowers/specs/2026-12-23-pilote-suivi-paiements-admin.md
- [x] SQL fixture: safe totals, one row per booking, anomaly precedence, no direct IDs, enforce admin and invalid parameters.
- [x] Test service parsing and page rendering with mocked fixtures, no real API.
- [x] Implement migration 0067, admin route and links, protect branch, update private HTTP check.
- [x] Full tests, local SQL fixtures, lint/compile/typecheck, mobile and desktop, compare remote and integrate pilot only.
