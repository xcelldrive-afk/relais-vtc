# Aller-retour en une seule réservation (migration 0122)

Le client ajoute la date et l'heure du retour dès le départ. Il voit un seul total et envoie une seule fois.

## Règles
- Deux courses entières sont créées : chacune a son prix figé, sa référence, son suivi, son annulation et sa facture. L'aller et le retour affichés ensemble sont la somme de ces deux prix ; il n'y a pas de remise.
- Tout ou rien : si un des deux trajets est refusé, aucun n'est créé (`public_round_trip_once`, `place_round_trip`). Un double envoi redonne les mêmes courses : l'identifiant du retour est tiré de celui de l'aller.
- Le retour part après la fin de l'aller (durée calculée). « Confirmation immédiate » n'est annoncée que si le chauffeur est libre aux deux heures, avec 15 minutes entre les deux. Sinon il répond aux deux demandes.
- Mêmes passagers, mêmes bagages, mêmes options des deux côtés. Les options sont comptées deux fois.
- Une course confirmée par Relais VTC : les deux trajets sont proposés séparément et peuvent avoir deux chauffeurs.
- Le numéro de vol ou de train du retour part avec le trajet retour seulement.
- Pas d'aller-retour avec la demande à un collègue du réseau (chauffeur habituel indisponible).

## Écrans
`/reserver`, page de réservation d'un chauffeur, récapitulatif, page de confirmation et suivi : chaque trajet montre l'autre. « Besoin du retour ? » disparaît quand il existe déjà. À la voix, « aller-retour » ouvre le champ du retour.

## Données
`round_trips` garde les deux liens de suivi, sans accès pour les chauffeurs ni les clients. Effacée après un an par la tâche du soir.

## Limites
- Le client reçoit un e-mail par trajet.
- Annuler un trajet n'annule pas l'autre.
- Deux courses comptent dans la limite de cinq par jour et par téléphone.
