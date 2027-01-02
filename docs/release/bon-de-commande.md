# Bon de commande et facture de course (0119)

## Bon de commande
Justificatif de la réservation préalable d'un VTC : article R. 3120-2 du Code des transports, arrêté du 6 août 2025, en vigueur depuis le 29 octobre 2025.

| Mention de l'arrêté | Source |
|---|---|
| Nom et coordonnées de l'exploitant | Ma facturation, sinon téléphone du compte |
| Numéro au registre des VTC | Ma facturation |
| SIREN ou SIRET | Ma facturation |
| Nom et téléphone du client | la course |
| Date et heure de la réservation | enregistrement de la course, jamais saisies |
| Date et heure de la prise en charge | la course |
| Lieu de la prise en charge | la course |

- Toute course confirmée en a un, sans action du chauffeur. Il est lu en direct : une course modifiée donne un bon à jour.
- Chauffeur : lien sur la course et bouton dans le mode conduite. L'écran suffit pour un contrôle ; le PDF sert sans réseau.
- Client : PDF sur son suivi, dès que la société du chauffeur est complète.
- Il manque une mention : le bon l'affiche « à compléter » et le dit en haut. Rien n'est inventé.
- Course enregistrée après l'heure de départ : le bon prévient qu'il ne prouve pas une réservation préalable.
- Un collègue voit le bon seulement pendant la course, sans le prix du client.

## Facture
- Société, client et lignes sont recopiés à l'émission, puis ne changent plus. Options, attente et frais ont chacun leur ligne.
- Client professionnel : nom, adresse et SIREN depuis la fiche client, ou donnés par le client sur son suivi pendant la course.
- Société du chauffeur incomplète à la fin de la course : la facture est complétée une seule fois quand il remplit « Ma facturation ».
- Essais : numéro `TEST-FA-…`, mention « MODE TEST ». Vraies factures : `FA-…-00001` par chauffeur, sans trou.
- Administration → Factures ouvre les vraies factures. La base refuse sans la case « Mon comptable a validé ». Les paiements en ligne restent fermés.

## À faire confirmer
- Comptable : exemple de facture, taux de TVA, option pour la TVA sur les débits.
- Textes lus sur un site juridique qui reprend l'arrêté ; la page de Légifrance n'a pas pu être ouverte ici.
- Facturation électronique obligatoire pour les petites entreprises en septembre 2027 : plateforme agréée à choisir.

## Vérifications
SQL : `packages/db/tests/0119_order_form_invoice.sql`. Web : `order-form.test.ts`, `client-billing.test.ts`, `paper.test.ts`.

## Compléter sa société en une minute
- Un chauffeur qui a une course et une société incomplète le voit sur l'accueil, la fiche de course, le mode conduite et le bon. Rien n'est bloqué.
- `/espace/en-regle` ne demande que ce qui manque : registre VTC, SIRET (clé contrôlée), adresse, téléphone. Elle complète, sans jamais remplacer une valeur déjà saisie.
- « Société et registre VTC » fait partie du nécessaire dans la préparation de la fiche, donc aussi dans le rappel que l'administrateur envoie. Il est prévenu avant de valider un chauffeur incomplet.
