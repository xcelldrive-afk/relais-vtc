# Reprise d’un trajet depuis l’historique passager

## Intent
Permettre au passager de reprendre le parcours d'une course terminée ou réserver le retour avec son chauffeur référent actuel (ou demander le réseau dans le formulaire existant). Une nouvelle réservation doit nécessiter une nouvelle date, un calcul et une validation explicite.

## Design
- Une carte terminée, non remplacée, montre « Réserver à nouveau » et « Réserver le retour ».
- Page privée pilote /passager/courses/reprendre ; URL contenant seulement référence, page historique et sens. Utilise l'identité authentifiée/confirmée, la lecture SQL historique existante sous RLS et le rattachement courant. Aucun dossier d'un autre compte, aucune adresse dans l'URL.
- Réutiliser uniquement les deux textes d'adresse. Ne pas réutiliser de coordonnées non vérifiées, ancien prix, contact, date, options, commission, paiement ou réservation. Sélection explicite de suggestions (recherche seulement à la prise de focus/édition, non en arrière-plan). Le formulaire habituel recalcule et valide la nouvelle demande.
- Si historique paginé modifié ou indisponible : revenir à l'historique ; si le compte n'a plus de référent disponible : revenir à son espace.
- Sans migration ni nouvelle API externe ; aucune publication, paiement ou message automatique. Pilote uniquement.

## Plan de test
Tests de lecture par session, exactitude de référence et sens, refus d'une course active/remplacée, liens et formulaire, absence de géocodage tant que le passager n'interagit pas. Vérifications générales pnpm -r test, typecheck, pilot:check.
