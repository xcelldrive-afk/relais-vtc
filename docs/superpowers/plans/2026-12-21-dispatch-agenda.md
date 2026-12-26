# Disponibilités du dispatch Implementation Plan

> **For agentic workers:** use superpowers:executing-plans.

**Goal:** Afficher et simuler les conflits d'agenda avant l'affectation.
**Architecture:** Helper chronologique pur utilisé par la simulation et les offres du chauffeur ; adaptateur serveur sous RLS.
**Tech stack:** Next.js, TypeScript, PostgreSQL existant, Vitest.
**Spec:** docs/superpowers/specs/2026-12-21-dispatch-agenda.md

## Review focus
Trajet à cheval sur minuit, battement exact, absence en cours de trajet, données invalides, résultat de lecture plafonné ou indisponible.

- [x] Écrire puis faire échouer les tests de `proposedSlot` et `agendaConflict` ; implémenter l'intersection d'intervalles.
- [x] Ajouter un scénario fictif et afficher le motif dans le dispatch admin.
- [x] Interroger les plages du chauffeur sous RLS, afficher un avertissement sans modifier Accepter.
- [x] Vérifier la suite de tests, le typage et la compilation avant intégration au pilote.
