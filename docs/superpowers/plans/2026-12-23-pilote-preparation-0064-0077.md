# Préparation de la mise à jour isolée
**Goal:** préparer un lot exact et vérifié avant de demander l'accord de mise à jour.
**Architecture:** module sans réseau, validatePilotTarget historique, catalogue détaillé, transaction injectable et tests mock + PGlite local.
**Spec:** docs/superpowers/specs/2026-12-23-pilote-preparation-0064-0077.md
- [x] Tests du manifeste fixe, destination, baseline et état partiel.
- [x] Tests du contrôle avant/après, annulation et refus de commit sans mode explicite.
- [x] Implémenter et tester le module, sans exécutable de migration réelle.
- [x] Simulation PGlite à partir de 0063 avec données fictives, rehearsal, application locale, reprise idempotente et fixtures 0064–0077.
- [x] Checklist Preview, tests web, compilation, typecheck, comparaison du lot GitHub.
- [ ] Demander autorisation spécifique de migration et de déploiement Preview (pas production).

Résultats : 1 652 tests applicatifs, 9 tests de migration (16 contrôles Node avec les 7 existants), compilation/types, 58 HTTP, simulation localement 0001–0063 puis 0064–0077, interruption et rollback, rejeu, données fictives conservées, 14 fixtures TESTS_OK. Aucune connexion/règle réelle modifiée.
