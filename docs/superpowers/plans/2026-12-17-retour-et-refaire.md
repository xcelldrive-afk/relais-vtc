# Course retour et « Refaire cette course » — plan

**Goal:** depuis la fiche d'une course, créer en deux gestes la course retour (adresses inversées) ou la même course une autre fois (clients réguliers), formulaire déjà rempli ; corriger le collage qui remplace le client choisi.

**Architecture:** aucune migration. `lib/bookings/template.ts` lit la course (détenteur seulement, RLS) et renvoie un modèle ; la page « Nouvelle course » le reçoit par `?depuis=<id>&type=retour|refaire` et pré-remplit le formulaire. Le prix est toujours recalculé avec la grille du jour (jamais recopié). L'heure est toujours marquée « À vérifier ».

## Décisions
- Retour : départ = arrivée de l'aller, arrivée = départ de l'aller ; heure proposée = aller + 3 h, à vérifier.
- Refaire : même heure de Paris, de semaine en semaine, à la première date au moins 2 h dans le futur ; à vérifier.
- Recopiés : passagers, bagages, véhicule, options encore proposées par le chauffeur, client, partenaire apporteur. Pas recopiés : notes, message du client, prix.
- Réservé au détenteur (le client lui appartient). Un collègue ne voit pas les boutons ; l'URL forgée renvoie un formulaire vide.
- Collage : un client reconnu remplace le choix ; sinon, si le message ne donne ni nom ni téléphone, le client déjà choisi reste.

## Tâches
1. `nextPickup(kind, original, now)` et `rideTemplate(driverId, bookingId, kind)` — tests d'abord.
2. `pickClient(current, matched, draft)` — tests d'abord ; branché dans `applyDraft`.
3. Page « Nouvelle course » + formulaire pré-rempli ; boutons sur la fiche de la course (détenteur).
4. README, suite complète, build, push, vérification du site de test.
