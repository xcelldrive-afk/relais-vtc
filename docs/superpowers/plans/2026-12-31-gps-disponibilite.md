# GPS disponible et campagne de test Nantes

Objectif : classer les chauffeurs testeurs sur leur position GPS récente, jamais sur une ville déclarée. Un mode volontaire et séparé du suivi pendant une course.

- [ ] Tests de classement précis, fraîcheur maximale 60 s, précision 150 m, exclusion des indisponibles.
- [ ] Session de disponibilité privée : une seule dernière position par chauffeur, expiration 8 h, révocation, accès serveur limité aux chauffeurs vérifiés ayant activé les courses XCELL.
- [ ] API authentifiée, écran de consentement et mise à jour toutes les 15 s lorsque le navigateur est actif. Ne pas annoncer le fonctionnement en arrière-plan avec cette version.
- [ ] Vérifier migrations sur une base isolée, protections et UI ; aucune publication ni collecte réelle depuis cette branche.
- [ ] Étape suivante : adaptation du service natif Android pour les chauffeurs volontaires écran verrouillé, puis déclenchement test séparé des vraies réservations, avec liste des testeurs figée et envoi de propositions explicitement TEST. Pas de course, facture, paiement ou client réel. Pas de notification avant autorisation des horaires et validation technique.

## Mise en service, après approbation
1. Appliquer les migrations 0125–0126 en Preview isolée d'abord et faire vérifier les accès privés.
2. Compiler Android 0.4.2 (pont natif v6), sans autorisation permanente en arrière-plan : service visible déclenché par le chauffeur. Confirmer position et son sur un téléphone réel. Aucune affirmation de son sur seule base d'un accusé Expo.
3. Déployer l'interface et les migrations en production uniquement après validation. Chaque chauffeur doit activer volontairement Disponibilité GPS et les notifications dans son application.
4. Configurer sur Vercel, sans divulguer : RELAIS_QA_DRIVER_IDS (UUID des comptes testeurs actifs figés, pas de nouveaux inscrits), RELAIS_QA_FROM et RELAIS_QA_UNTIL (UTC, durée maximale 24 h), RELAIS_QA_DISPATCH_SECRET (aléatoire, 32 caractères au minimum). Ne jamais mettre ces valeurs dans le code ou les journaux.
5. Le workflow GPS dédié utilise les variables GitHub RELAIS_QA_ENABLED=true, RELAIS_QA_FROM, RELAIS_QA_UNTIL et le secret du même nom. Par défaut, rien ne part. Assurer que la fenêtre concorde côté serveur. Les déclenchements planifiés GitHub peuvent être retardés ; pas de rattrapage des créneaux manqués.
6. L'écran /admin/dispatch/tests distingue les destinataires, appareils, accusés Expo et réponses. Si aucun GPS frais volontaire ou aucun agenda compatible, zéro envoi. Un seul test par quart d'heure ; tests sans paiement, facture, course ou client. Désactiver la variable et supprimer le secret après la fenêtre.

Le partage GPS de cette version est ouvert uniquement aux comptes de la liste de test pendant la fenêtre autorisée. En dehors de la fenêtre, toute nouvelle position est refusée ; la révocation reste possible.
