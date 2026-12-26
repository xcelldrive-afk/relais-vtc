# Simulation du dispatch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans.

**Goal:** Valider les premiers arbitrages de dispatch avec des scénarios fictifs.
**Architecture:** Moteur TypeScript déterministe + écran Next.js en lecture seule, accessible aux administrateurs du pilote.
**Tech Stack:** Next.js, TypeScript, Vitest.
**Spec:** docs/superpowers/specs/2026-12-21-simulation-dispatch.md

## Global Constraints
Pas de position réelle, pas de requête à Google, pas d'écriture ou de migration, pas de notification, pas de déploiement automatique.

## Review Focus
Échéance exacte, véhicule trop petit, qualité du temps estimé, refus quand personne n'est disponible et stabilité en cas d'égalité.

- [x] Faire échouer les tests de `rankDispatch(request, candidates)` dans `apps/web/src/lib/dispatch/rank.test.ts`.
- [x] Implémenter `rankDispatch` et les scénarios dans `apps/web/src/lib/dispatch/`.
- [x] Ajouter l'écran protégé `/admin/dispatch` et son accès dans l'accueil admin du pilote. Vérifier la branche et les tests.
- [x] Documenter les lots, vérifier le typage, la suite et la compilation.
