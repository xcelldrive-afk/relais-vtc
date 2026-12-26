# Reprise paiement pilote – Implementation Plan
**Goal:** Retry test payment safely without duplicate confirmation.
**Architecture:** numbered attempts, unique active/paid constraints; booking lock serializes prepare/bind/events; canonical priority review, paid, pending, last. Signed terminal event unlocks retry; late payment review.
**Tech stack:** PostgreSQL, Next.js/Vitest.
**Spec:** docs/superpowers/specs/2026-12-23-pilote-reprise-paiement.md
- [x] SQL fixture: local expiry cannot retry; signed terminal session permits retry; same click reuses attempt; old event cannot validate; cap three; unauthorized access denied.
- [x] Page fixture: failed/expired retry allowed only with explicit retryable boolean; no new payment while uncertain.
- [x] Migration 0066, status read and page wiring, isolated branch no auto-deploy.
- [x] Run all tests, SQL local, build, typecheck and visual QA, compare and integrate pilot only.
