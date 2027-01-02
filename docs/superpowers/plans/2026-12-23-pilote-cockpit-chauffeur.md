# Cockpit chauffeur — Implementation Plan
**Goal:** Un accueil plus direct et des accès mobiles lisibles.
**Architecture:** Composant serveur PilotDriverCockpit avec Dashboard déjà autorisé, compteurs facultatifs, contrôle réservation, outils existants en slot. Composant client PilotDriverNav avec liste fixe et correspondance de routes existante.
**Spec:** docs/superpowers/specs/2026-12-23-pilote-cockpit-chauffeur.md
- [x] Tests du cockpit : course active avant pilotage réservation, statut pending/suspendu, zéros vs erreur de compteurs, aperçu et chevauchement, raccourcis/slot, montant facturé exact.
- [x] Implémenter l'accueil pilote sans modifier les lectures SQL ni l'accueil hors pilote.
- [x] Tests et implémentation navigation dédiée : cinq liens, active exacte ou sous-page, pas d'accès admin ou faux onglet actif.
- [x] Suite, build, typecheck, recette HTTP, rendus fictifs 320/390/640/768/1280, clavier et réduction de mouvement.
- [ ] Comparer fichiers, intégrer au code pilote uniquement, aucune migration ou publication.

Résultat local : 1 651 tests, compile/typecheck, 58 contrôles HTTP, 15 rendus fictifs, focus et cibles 44 px, motion réduit et normal vérifiés. Aucune migration nouvelle.
