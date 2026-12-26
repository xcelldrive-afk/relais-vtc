# Dépenses du chauffeur (0102, 0103)

- Menu, Activité et facturation, « Mes dépenses » (aussi depuis « Mes chiffres »).
- « Il te reste » = gains de ses courses (conduite et commissions de partage, registre de test) moins ses dépenses du mois.
- Une dépense : montant TTC, date passée, catégorie, note facultative. « Même montant chaque mois » pour l'assurance ou la location ; elle s'arrête quand il le décide, le mois en cours compris.
- Les frais du carnet d'entretien des véhicules sont comptés sans double saisie. Une intervention annulée ne compte pas.
- Fichier CSV des 12 derniers mois. Une note ne peut pas y devenir une formule de tableur.

## Photo du ticket (0103)
- À la saisie ou plus tard : prendre la photo, la remplacer, la retirer. Supprimer la dépense supprime son ticket.
- Réduite dans le navigateur (JPEG, 300 Ko au plus). Position GPS et données de l'appareil ne sont pas gardées.
- « Télécharger les tickets du mois » : un PDF, une page par ticket avec date, catégorie et montant.
- Rangée dans la base, car le stockage de fichiers est coupé sur le pilote. À déplacer vers ce stockage avant d'ouvrir à beaucoup de chauffeurs. 2 000 tickets au plus par chauffeur.

## Limites voulues
- Carnet privé : ni l'administrateur ni les collègues n'y ont accès, et rien n'entre dans le registre financier.
- Pas une comptabilité : ni TVA récupérable, ni conseil fiscal. Le chauffeur garde ses justificatifs.

## Vérifications
- SQL : `packages/db/tests/0102_driver_expenses.sql`, `0103_expense_receipts.sql`. Web : `lib/drivers/expenses.test.ts`, `receipts.test.ts`.
- Joué en local à 390 px (clair et sombre) et 1280 px : montant refusé, ajout, mensuelle, arrêt, suppression, export.
- Ticket joué en local avec une fausse photo de 12 mégapixels. Pas encore vérifié : appareil photo d'un vrai téléphone, photo HEIC d'un iPhone.
