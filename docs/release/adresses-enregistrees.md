# Adresses enregistrées du passager

Un client régulier enregistre son domicile, son travail et d'autres lieux qu'il nomme (« Maman », « École »), puis réserve sans les redire.

## Où
- `/passager/adresses` : ajouter, changer, retirer. Compte passager vérifié obligatoire.
- `/reserver` : une touche par adresse sous Départ et Arrivée ; le texte écrit filtre (« mai » donne Domicile).
- À la voix ou par écrit : « de chez moi à la gare », « de la maison au bureau », « chez maman ». Le récapitulatif montre l'adresse complète avant de voir le prix.

## Règles
- « la maison », « le bureau » : compris seulement si l'adresse existe, et jamais dans « maison de retraite » ou « bureau de poste ».
- « chez moi, 12 rue … » : l'adresse dite passe avant celle enregistrée.
- « chez moi » sans adresse enregistrée : l'heure et l'autre lieu sont gardés, et la rue et la ville sont demandées.
- Un nom qui ressemble à un jour, une heure ou un lieu courant est refusé (« Demain », « Gare »).
- 20 adresses au plus, un seul domicile, un seul travail.

## Données
- Table `app.passenger_places` (migration 0120), privée : ni chauffeur, ni partenaire, ni administrateur. Un chauffeur ne reçoit que l'adresse du trajet réservé.
- Effacées quand le client les retire, ou après 3 ans sans usage (tâche du soir). Politique de confidentialité à jour.
- Sur un site dont la base n'a pas encore la migration, la réservation marche sans ces adresses et `/passager/adresses` annonce une indisponibilité.

## Limites
Depuis le 29/12/2026, les adresses et la réservation à la voix sont aussi sur la page d'un chauffeur (`/nom-du-chauffeur`), y compris l'aller-retour. Le changement s'applique aux prochaines réservations, jamais à une course existante.
