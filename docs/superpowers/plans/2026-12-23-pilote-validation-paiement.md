# Validation paiement pilote – Implementation Plan
> **For agentic workers:** Work test-first; no deployment or real migration.
**Goal:** Distinguish acceptance from confirmed sandbox payment and prevent unpaid departure.
**Architecture:** owner-only policy, canonical SQL state and trigger, role-limited state lookup; React state labels and safe fallback.
**Tech Stack:** PostgreSQL, TypeScript, Next.js/Vitest.
**Spec:** docs/superpowers/specs/2026-12-23-pilote-validation-paiement.md
## Tasks
- [x] SQL fixture: policy off, unpaid blocked, verified matching paid passes, expired/cancelled or changed booking not paid, unauthorized lookup returns no row; no ledger change.
- [x] TypeScript test: waiting and unavailable never render confirmed; paid/none remain distinct; no leak of private payment details.
- [x] Implement migration 0065 and status reader, wire passager/chauffeur/admin/tracking; retain database owner ACL and default disabled config.
- [x] Run fixture migrations locally, all tests and pilot build and controls; compare and integrate pilot only.
