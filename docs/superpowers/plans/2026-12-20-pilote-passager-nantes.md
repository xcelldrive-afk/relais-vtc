# Relais VTC Nantes — plan d’implémentation

> **For agentic workers:** Exécuter un lot à la fois, tests avant code et validation navigateur avant intégration.

**Goal:** Livrer un parcours passager Nantes clair et utilisable sur mobile sans remplacer le travail existant.
**Architecture:** Réutiliser l'annuaire vérifié, les liens gare/aéroport et les actions existantes. Vérifier le prix au serveur avant le SQL et conserver le suivi privé par jeton.
**Tech stack:** Next, Tailwind, Vitest. Aucune nouvelle dépendance.
**Spec:** [Pilote passager Nantes](../specs/2026-12-20-pilote-passager-nantes.md)

## Contrôles de revue
- Montant ou nature du prix modifiés : zéro création avant nouvel accord explicite.
- L'entrée passager ne dépend ni d'un compte ni d'un faux chauffeur.
- Le retour à l'étape trajet n'affiche pas un ancien prix.
- Annulation/absence : pas de progression fictive ; rafraîchissement arrêté.
- Les documents, factures et autres outils chauffeur restent accessibles.

## Lots
1. Accueil passager et espace pro : CTA Nantes vers l'annuaire et raccourcis aéroport/gare, simulateur pro conservé.
2. Formulaire et serveur : scénarios prix identique/différent/absent ; récapitulatif et resoumission explicite.
3. Suivi : états testés, rafraîchissement seulement écran visible et état actif, préserver annulation et avis.
4. Projet : vérification 360/390/desktop ; tests, lint, types et build ; revue en brouillon puis recette préproduction.

## Recette avant ouverture
- Sur branche de test Neon, configurer au moins deux chauffeurs vérifiés fictifs et une demande test avec changement de prix. Vérifier également l’annulation avant échéance, le relais au second chauffeur et les états terminaux sur deux mobiles.
- Vérifier iOS Safari et Android Chrome, clavier et lecteur d’écran, changement de date après devis, connexion coupée et retour au suivi.
- Inviter cinq personnes à effectuer un transfert fictif, sans expliquer l’interface. Relever les erreurs, le temps jusqu’à l’envoi et si elles comprennent le prix et la différence entre demande et confirmation.
- Mesurer demandes et confirmations séparément avant d’étendre le pilote. Pas de paiement, de publicité, d’indexation, de GPS ni de déploiement automatique sur cette branche de revue.
