# Ruban de relais : identité, conduite, offres et suivi en direct

Branche `ux/pilote-ruban-relais`, partie de `release/pilote-chauffeurs-v1` (b73ad8f). Migrations 0080 et 0081 appliquées sur la base pilote le 24/12/2026, après accord de Mehdi. Sauvegarde Neon : `avant-0080-0081` (jusqu'au 23/01/2027).

## Contenu
- **Identité** : ruban de relais (logo, icônes, chargements), thème Auto / Jour / Nuit, couleurs regroupées dans `globals.css`.
- **Conduite** (`/espace/conduite`) : une action par étape ; terminer la course demande de glisser, car cela crée les factures.
- **Offre en plein écran** (`/espace/propositions/offre/[id]`) : compte à rebours, montant estimé, glisser pour accepter. L'acceptation reste contrôlée par la base.
- **Notifications push** : clés automatiques sur le pilote (dérivées du secret de session), à définir en production. Écran verrouillé : date et montant seulement.
- **Suivi client** : carte IGN, trajet, heure estimée hors trafic, photo du véhicule.

## Position du chauffeur
Partage volontaire, course par course. Une seule position gardée, masquée après 5 minutes, effacée à la fin de la course.
Sur le web, le partage s'arrête quand le chauffeur passe sur une autre appli. L'appli mobile (`apps/driver`) continue en arrière-plan, avec un jeton limité à cette course (12 h au plus).

## Sans les migrations 0080 et 0081
L'appli fonctionne comme avant : suivi par étapes sans carte ni photo, partage de position en erreur affichée, push indisponible.
## Reste à faire
1. Tester sur un vrai iPhone et un vrai Android : push, position, thème, glissement, puis position avec Waze à l'écran.
2. Appli mobile : créer le projet Expo (voir `apps/driver/README.md`).
3. Faire valider par le juriste la partie position de la politique de confidentialité.
4. Production : appliquer 0080 et 0081, puis définir une paire de clés VAPID propre.

## Vérifier
```sh
pnpm typecheck && pnpm test
npm install --prefix /tmp/pglite --no-save --ignore-scripts @electric-sql/pglite@0.6.4
node apps/web/scripts/rehearse-0080-0083.pglite.mjs /tmp/pglite/node_modules/@electric-sql/pglite
```
