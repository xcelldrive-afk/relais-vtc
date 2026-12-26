# Tableau de bord de flotte Implementation Plan
**Goal:** Synthèse de gestion d'une équipe autorisée, vue responsable ou gestionnaire.
**Architecture:** Une requête avec contexte auth et deux projections existantes, validation Zod, agrégation sans identifiants privés. Page SSR et lien depuis Mon équipe.
**Spec:** docs/superpowers/specs/2026-12-23-pilote-tableau-flotte.md
- [x] Tests unitaires de readFleetDashboard: deux équipes, propriétaire, gestionnaire, révocation, suspension, panne/config invalide, parc non partagé.
- [x] Implémenter le modèle de lecture, sans migration ni nouveau privilège.
- [x] Tester lien et page SSR (auth, notFound, scopes, données absentes), puis créer l'interface et les animations.
- [x] Vérifier suite complète, build, typecheck, contrôles HTTP, rendu fictif 320/390/768/1280 et préférence reduced motion.
- [x] Vérifier diff et préparer l’intégration uniquement au pilote, pas de déploiement ni changement de base.

Résultat local : 1 641 tests, compilation et types réussis, 58 contrôles HTTP, 15 rendus fictifs, motion actif et préférence réduite vérifiés ; aucune migration nouvelle.
