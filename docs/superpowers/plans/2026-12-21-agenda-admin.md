# Dispatch assisté : vérifier un vrai créneau
Depuis une demande web en attente, l’administrateur du pilote peut vérifier le créneau contre les absences et les courses actives des chauffeurs vérifiés. Afficher uniquement le nom professionnel et le résultat. Un agenda sans conflit ne signifie ni disponibilité déclarée, ni conformité, ni faisabilité du trajet. Aucune affectation, offre, coordonnée client ou géolocalisation.
1. Tester en SQL le refus non-admin, l’absence, le chevauchement, l’absence de conflit, les statuts hors périmètre et la réponse minimale.
2. Ajouter la migration 0034, un écran privé en lecture seule et un lien depuis la liste des demandes. En cas d’erreur, ne rien présenter comme vérifié.
3. Vérifier la migration avec des données fictives, les tests du dépôt et la compilation. Appliquer la migration uniquement sur la base de test avant d’ouvrir cette phase.
