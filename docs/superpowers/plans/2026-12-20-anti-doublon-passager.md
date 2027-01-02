# Une tentative, une demande de course

- Pour un même formulaire passager, renvoyer la référence existante lorsque le reçu est perdu après l’enregistrement.
- Enregistrer la demande et son identifiant de tentative dans la même transaction, sérialiser les appels concurrents pour cette seule tentative.
- L’identifiant est aléatoire, hors URL. Le serveur compare une empreinte de la demande validée, ne renvoie rien si les données ont changé et n’expose pas les nouvelles fonctions aux rôles de l’application.
- Aucun doublon ne doit être créé par une nouvelle tentative sur le même formulaire ouvert ; changer de formulaire ouvre une nouvelle tentative. Pas de modification du parcours de prix ni de l’annulation.
- Vérifier les retours du serveur, la protection des droits SQL, l’absence d’insertion au second appel et le code de revue. Migration additive, aucune application en ligne ; recette utilisateur reportée.
