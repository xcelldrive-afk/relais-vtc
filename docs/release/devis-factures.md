# Devis et factures à l'en-tête du chauffeur (0094)

## Ce que fait le chauffeur
1. **Ma facturation** : logo, forme juridique, nom ou capital, RCS, téléphone, e-mail, site, IBAN, ligne de bas de page.
2. **Mes devis et factures** : « Nouveau devis » ou « Nouvelle facture ». Client repris du fichier, jusqu'à 30 lignes, remise en prix négatif, total en direct.
3. Il vérifie l'aperçu, puis émet : le document reçoit son numéro et ne change plus.
4. Il envoie le lien privé ou le PDF. Le client lit, télécharge et accepte un devis en ligne avec son nom.
5. Un devis devient une facture. Une facture se marque payée, ou s'annule par un avoir.

Une course a déjà sa facture automatique : depuis une course, on prépare seulement un devis. Les factures et bons de course prennent le même en-tête.

## Règles
- Même série de numéros que les factures de course (FA, DV), sans trou ; avoirs en AV.
- Émission refusée tant qu'il manque une mention obligatoire de la société, l'adresse du client ou la date de la prestation.
- Coordonnées, lignes et montants figés à l'émission, y compris contre une modification directe en base. Le logo reste celui du moment.
- `app.billing_settings.live = false` : tout porte « MODE TEST » et un numéro `TEST-…`. Passage au réel dans Administration → Factures, après validation du comptable (0119). Voir `bon-de-commande.md`.
- Lien : 192 bits au hasard, non indexé, 30 essais par visiteur et par 10 minutes. Le journal garde les émissions et les avoirs.
- Factur-X (profil MINIMUM) joint aux factures émises.

## À faire confirmer par le comptable avant tout usage réel
- Mentions des factures selon la forme juridique et le client.
- Taux par type de prestation (transport 10 %, mise à disposition, frais).
- Mention de franchise : « art. 293 B du CGI », dont la référence change après 2027.
- Facturation électronique obligatoire pour les petites entreprises en septembre 2027 : le profil MINIMUM ne suffira pas, il faudra une plateforme agréée.
- Exemple de facture à lui montrer : celui d'une course d'essai. Les numéros réels partent de 1, les essais ont leur propre série.

## Vérifications
- SQL : `packages/db/tests/0094_driver_paperwork.sql`. Web : `src/lib/documents/paper.test.ts`. Partagé : `free-documents.test.ts`.
- Parcours joué en local : saisie illisible, société incomplète, IBAN faux, émission, autre chauffeur refusé, faux lien, accord du client, facture, paiement, avoir, export.
- Pas encore vérifié : vrai téléphone, vraie impression.
