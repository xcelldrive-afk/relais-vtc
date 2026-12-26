# Guidage chauffeur Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans.

**Goal:** Ouvrir le bon itinéraire depuis la fiche de course du chauffeur Web affecté.
**Architecture:** Helper sans dépendance, réutilisant l'autorisation et le statut de la fiche existante.
**Tech Stack:** Next.js, TypeScript, Vitest.
**Spec:** docs/superpowers/specs/2026-12-21-guidage-chauffeur.md

## Global Constraints
Pilote Web uniquement ; pas de déploiement automatique, nouvelle clé, migration ou appel Google avant le clic.

## Review Focus
Affectation à un autre chauffeur, brouillon ou course close, transition « Client à bord », adresse contenant des caractères spéciaux, adresse absente ou trop longue.

- [x] Écrire et faire échouer les tests de `rideNavigation(ride)` dans `apps/web/src/lib/rides/navigation.test.ts`.
- [x] Implémenter `rideNavigation(ride)` : `{ label: string; href: string } | null` dans `apps/web/src/lib/rides/navigation.ts`, puis l'afficher dans la fiche avec `rel="noopener noreferrer"`.
- [x] Mettre à jour le guide avec le test de l'arrivée puis de la dépose ; valider typecheck, tests et compilation.
