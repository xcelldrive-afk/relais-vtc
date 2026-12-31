# GPS disponible et campagne de test Nantes

Objectif : classer les chauffeurs testeurs sur leur position GPS récente, jamais sur une ville déclarée. Un mode volontaire et séparé du suivi pendant une course.

- [ ] Tests de classement précis, fraîcheur maximale 60 s, précision 150 m, exclusion des indisponibles.
- [ ] Session de disponibilité privée : une seule dernière position par chauffeur, expiration 8 h, révocation, accès serveur limité aux chauffeurs vérifiés ayant activé les courses XCELL.
- [ ] API authentifiée, écran de consentement et mise à jour toutes les 15 s lorsque le navigateur est actif. Ne pas annoncer le fonctionnement en arrière-plan avec cette version.
- [ ] Vérifier migrations sur une base isolée, protections et UI ; aucune publication ni collecte réelle depuis cette branche.
- [ ] Étape suivante : adaptation du service natif Android pour les chauffeurs volontaires écran verrouillé, puis déclenchement test séparé des vraies réservations, avec liste des testeurs figée et envoi de propositions explicitement TEST. Pas de course, facture, paiement ou client réel. Pas de notification avant autorisation des horaires et validation technique.
