# Arrivées en tableau pour les partenaires

Une agence, un hôtel ou un tour-opérateur réserve jusqu'à 30 courses en une fois, depuis son espace partenaire (`/partenaire/<lien>/reserver`).

1. Il colle ses cellules Excel ou Google Sheets, ou choisit un fichier CSV. Colonnes nécessaires : date, heure, départ, arrivée, nom, téléphone. En plus : e-mail, passagers, bagages, vol ou train, remarque.
2. Chaque ligne illisible est expliquée. Il corrige, ou continue sans elle.
3. Chaque lieu se vérifie une seule fois, même s'il revient vingt fois.
4. Il voit tous les prix et le total, au tarif du chauffeur.
5. Il confirme avoir prévenu ses clients, puis envoie. Il reçoit un lien de suivi par client.

## Règles
- Même chemin qu'une demande en ligne : prix recalculé et figé, absences et places contrôlées, confirmation immédiate si le chauffeur est libre, sinon il répond.
- Partenaire et commission viennent du lien secret, jamais du navigateur.
- Un identifiant par ligne : un nouvel essai retrouve la course au lieu d'en créer une deuxième. Prix changé : rien n'est créé sans nouvel accord.
- Deux lignes identiques : la seconde est arrêtée. Cinq demandes par jour au plus avec le même téléphone.
- Tableau lu sur l'appareil. Aucun fichier conservé. Aucune donnée de santé.

## Limites
- Fichier .xlsx non lu : copier les cellules suffit.
- Toutes les courses vont au chauffeur du lien, qui peut les partager à ses collègues.
- L'heure du tableau est l'heure de prise en charge, pas celle de l'atterrissage.

Tests : `arrivals.test.ts`, `reserver/actions.test.ts`.
