# Problème sur une course (0100)

## Côté client
- Sur la page de suivi : « Un problème avec cette course ? », dès l'heure de départ passée et pendant 30 jours.
- Motifs : objet oublié, chauffeur non venu, prix ou facture, déroulement de la course, autre demande.
- Un seul échange par course. Le client peut le fermer (« C'est réglé ») puis en ouvrir un autre.
- « Demander l'aide de Relais VTC » s'ouvre après une réponse du chauffeur, sans réponse sous 24 heures, ou tout de suite si le chauffeur n'est pas venu.
- Limites : 6 messages par 24 heures, 40 par course, 1 000 caractères.

## Côté chauffeur
- Cloche, téléphone et accueil : « Un client attend ta réponse ». La réponse se fait sur la fiche de la course.
- C'est le chauffeur qui détient le client qui répond. Le collègue qui a roulé ne voit que les objets oubliés, car c'est lui qui a le véhicule.

## Côté administrateur
- `/admin/problemes` : seulement les dossiers où le client a demandé de l'aide. Les autres échanges restent privés.
- Réponse au client, avec ou sans fermeture du dossier, et compteur sur l'accueil.
- Aucun argent ne bouge depuis cet écran : un remboursement reste une décision humaine, à part.

## Données
- Les alertes ne portent que le motif et la référence, jamais le message.
- Tables lues seulement par les fonctions de la migration. Les messages disparaissent avec la course.
- À fixer avec l'avocat : durée de conservation des échanges.
- Plateformes et assistance : hors de ce circuit.

## Vérifications
- SQL : `packages/db/tests/0100_ride_issues.sql`. Web : `lib/rides/issues.test.ts`, `suivi/[token]/issue-actions.test.ts`, e-mails.
- Joué en local à 390 px, clair et sombre : objet oublié, réponse, demande d'aide, clôture ; chauffeur non venu.
- Pas encore vérifié : vrai téléphone, vrai e-mail.
