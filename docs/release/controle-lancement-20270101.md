# Préparation au lancement Relais VTC — 1er janvier 2027

## Lecture, pas activation
Le tableau admin /admin/pilote distingue la présence de tables et fonctions, les réglages présents, les manques et les essais non vérifiés. Il ne valide aucun compte, ne produit aucun trajet, n'envoie rien et n'active aucun paiement. Il ne remplace ni les tests en environnement jetable ni une recette de bout en bout sur un téléphone. La configuration de production doit être auditée séparément.

Contrôle Vercel en lecture seule le 1 janvier : le domaine public et www pointent encore sur la version commerciale précédente ; l'alias pilote pointe sur la version de test précédente. Aucune publication durant le blocage de quota. Les noms de variables de production ont été listés sans déchiffrement : les cinq réglages NEON_STORAGE_* nécessaires au stockage privé ne sont pas déclarés en production. Leur absence est un blocage pour les pièces justificatives, pas une preuve de défaut du code. Les noms Brevo, Routes/Maps, Sentry et Auth sont déclarés ; leurs valeurs, quotas et livraisons n'ont pas été vérifiés.

## Ordre de validation
1. Préversion isolée : vérifier la révision Git exacte, le résultat de compilation et les nouvelles migrations. Préparer une sauvegarde de la base test, répéter la migration avec rollback, appliquer uniquement à la base pilote identifiée. Vérifier l'alias et les comptes conservés avant de proposer un test.
2. Enveloppe commerciale : contrôler le formulaire de réservation avec un passager fictif, prix et trajet aller/retour, correction d'adresse, confirmation et reprise après coupure, annulation et reçu. Vérifier indépendamment l'isolation des comptes et des contacts.
3. Chauffeur et administration : inscription et vérification de pièces, sélection des offres, gestion de course et annulation. Aucun test de notification à un chauffeur réel sans accord préalable, GPS actuel et dispositif de test isolé.
4. Intégrations : stocker et lire une pièce fictive dans un seau privé de test, recevoir un e-mail de test, examiner quotas/erreurs de transport et appel de routage. La présence d'un réglage n'est pas une validation du fournisseur.
5. Application mobile : contrôler package et environnement distincts, signature, installation physique, autorisations GPS/notifications. Google Play et Apple Developer en cours ; l'inspection de l'appareil et les comptes développeurs ne sont pas confirmés par le code.
6. Mise en service : pièces pro et assurances, conditions légales, sauvegarde et vérification du déploiement commercial, migration distincte autorisée. Garder le paiement réel désactivé jusqu'à validation séparée ; confirmer les conditions du premier trajet commercial et plan de retour arrière.

Le contrôle `pnpm --filter @relais/web production:check` est une vérification de réglages sans réseau. Il échoue si le stockage est incomplet, si la base déclarée cible relais_pilote ou si un réglage de pilote mobile/GPS est présent. Il ne valide pas les valeurs ni les accès effectifs aux services.
