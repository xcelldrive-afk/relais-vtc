# Dépenses du chauffeur (0102)

- Menu, Activité et facturation, « Mes dépenses » (aussi depuis « Mes chiffres »).
- « Il te reste » = gains de ses courses (conduite et commissions de partage, registre de test) moins ses dépenses du mois.
- Une dépense : montant TTC, date passée, catégorie, note facultative. « Même montant chaque mois » pour l'assurance ou la location ; elle s'arrête quand il le décide, le mois en cours compris.
- Les frais du carnet d'entretien des véhicules sont comptés sans double saisie. Une intervention annulée ne compte pas.
- Fichier CSV des 12 derniers mois. Une note ne peut pas y devenir une formule de tableur.

## Limites voulues
- Carnet privé : ni l'administrateur ni les collègues n'y ont accès, et rien n'entre dans le registre financier.
- Pas une comptabilité : ni TVA récupérable, ni conseil fiscal. Le chauffeur garde ses justificatifs.
- Pas encore : photo du ticket.

## Vérifications
- SQL : `packages/db/tests/0102_driver_expenses.sql`. Web : `lib/drivers/expenses.test.ts`.
- Joué en local à 390 px (clair et sombre) et 1280 px : montant refusé, ajout, mensuelle, arrêt, suppression, export.
