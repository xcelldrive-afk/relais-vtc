# Ruban de relais : identité, conduite, offres et suivi en direct

Branche `ux/pilote-ruban-relais`, partie de `release/pilote-chauffeurs-v1` (b73ad8f). Aucun déploiement, aucune migration appliquée.

## Contenu
- **Identité** : ruban de relais (logo, icônes, chargements), thème Auto / Jour / Nuit, couleurs regroupées dans `globals.css`.
- **Conduite** (`/espace/conduite`) : une action par étape ; terminer la course demande de glisser, car cela crée les factures.
- **Offre en plein écran** (`/espace/propositions/offre/[id]`) : compte à rebours, montant estimé, glisser pour accepter. L'acceptation reste contrôlée par la base.
- **Notifications push** : inactives sans clés VAPID. Écran verrouillé : date et montant seulement.
- **Suivi client** : carte IGN, trajet, heure estimée hors trafic, photo du véhicule.

## Position du chauffeur
Partage volontaire, course par course. Une seule position gardée, masquée après 5 minutes, effacée à la fin de la course.
Limite du web : le partage s'arrête quand le chauffeur passe sur une autre appli (GPS). Le suivi en arrière-plan demande l'appli mobile.

## Sans les migrations 0080 et 0081
L'appli fonctionne comme avant : suivi par étapes sans carte ni photo, partage de position en erreur affichée, push indisponible.
Ne pas ajouter les clés VAPID avant la migration 0081.

## Mise en service, après accord de Mehdi
1. Vérifier que 0078 et 0079 sont appliquées, puis appliquer 0080 et 0081 sur la base **pilote** seulement.
2. Créer les clés VAPID et les ajouter à l'environnement Preview.
3. Tester sur un vrai iPhone (appli ajoutée à l'écran d'accueil) et un Android : push, position, thème, glissement.
4. Faire valider par le juriste la partie position de la politique de confidentialité, et son affichage au passager.

## Vérifier
```sh
pnpm typecheck && pnpm test
npm install --prefix /tmp/pglite --no-save --ignore-scripts @electric-sql/pglite@0.6.4
node apps/web/scripts/rehearse-0080-0081.pglite.mjs /tmp/pglite/node_modules/@electric-sql/pglite
```
