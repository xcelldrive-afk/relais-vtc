# Demande en ligne sans réponse (migration 0093)

Règle décidée par Mehdi le 25/12/2026 : le client peut choisir un autre chauffeur après **1 heure**, ou **15 minutes** si le départ est dans moins de 3 heures (`app.request_answer_by`).

| Moment | Chauffeur | Client |
|---|---|---|
| Demande envoyée | voit « Réponds avant 15:30 » sur la fiche | voit la même heure sur sa page de suivi |
| À la moitié du délai | une notification « Un client attend ta réponse » | |
| Délai passé | « Ton client peut maintenant choisir un autre chauffeur » | un e-mail, et la liste des autres chauffeurs avec leur prix |

- Chauffeurs proposés : même département, présents ce jour-là, assez de places, options demandées. Cinq au plus, du moins cher au plus cher. Le prix vient de la grille de chacun et est recalculé avant l'envoi.
- Le changement crée la nouvelle demande et annule l'ancienne d'un seul bloc (`app.public_switch_driver`). Trajet et coordonnées viennent de la première demande. Un double envoi donne une seule demande. Si le chauffeur vient de répondre, le changement est refusé.
- Confirmer, refuser ou envoyer un devis compte comme une réponse.
- **Clients protégés** : un client rattaché au compte d'un chauffeur, ou apporté par un de ses partenaires, n'est pas proposé à d'autres. Il voit seulement le bouton d'appel. Même chose à moins d'une heure du départ.

## Déclenchement
`/api/cron/relances` (clé `CRON_SECRET`) est à appeler toutes les 5 minutes. Sans planificateur, les relances partent quand le client ouvre sa page de suivi ou qu'un chauffeur a l'appli ouverte. Le choix d'un autre chauffeur sur la page de suivi ne dépend d'aucune relance.
