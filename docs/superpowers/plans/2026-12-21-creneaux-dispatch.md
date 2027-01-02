# Créneaux déclarés du pilote
Dans Mon agenda, le chauffeur peut ajouter ou retirer des créneaux futurs en heure de Paris. Les créneaux ne rendent pas un chauffeur réservé. L’admin vérifie en lecture seule qu’un créneau unique couvre la prise en charge jusqu’à la fin estimée plus 15 minutes. Un chevauchement partiel ou une déclaration absente ne justifie pas une présélection prioritaire ; une absence ou course existante la bloque toujours. Aucune heure d’agenda tierce ne remonte dans la réponse.
1. Migration 0038, table RLS par chauffeur, contrainte de 24 h par fenêtre et de doublon exact. Tests SQL : fenêtre exacte, partielle, absente, ancien comportement, refus de lecture/écriture croisée.
2. Formulaire et validation Paris (refuser heure inexistante ou ambiguë), échéance dans les 31 jours, retrait avec identifiant.
3. Vérifier PostgreSQL/PostGIS, tests de validation, compilation et redirection anonyme de la page chauffeur avant intégration.
