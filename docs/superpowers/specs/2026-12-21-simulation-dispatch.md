# Premier lot du dispatch : simulation administrative

Le cahier des charges prévoit de proposer une réservation au chauffeur admissible le plus rapide. Avant d'activer la position ou d'envoyer des offres, l'équipe doit pouvoir vérifier l'ordre et les refus sur des scénarios fictifs. L'admin du pilote dispose d'un écran « Simuler le dispatch » : une demande à Nantes, ses besoins et son délai ; la liste classée et le motif d'écart des autres chauffeurs.

Options : une attribution directe dès ce lot nécessiterait de nouvelles sources de disponibilité, des autorisations de géolocalisation et une prise atomique en base ; un simple classement à vol d'oiseau prendrait de mauvaises décisions. Choix : classement pur sur temps routiers fournis au moteur ; l'interface actuelle utilise exclusivement des exemples fictifs, sans clé ni lecture de profils. Aucun stockage, envoi d'offre, prise de course ou géolocalisation.

Un chauffeur doit être vérifié, avoir des justificatifs valides, desservir la zone, être disponible et disposer d'un véhicule de la bonne catégorie et de capacité suffisante. Avec une échéance, il doit pouvoir arriver au plus tard à cette heure. Les temps inconnus ne classent jamais en premier. Classement par durée puis par identifiant stable. Une demande incohérente ne donne aucune recommandation.
