# Entreprises : du devis à la course (0096)

1. La société prépare un déplacement, le valide et le transmet (inchangé).
2. L'administrateur présente un prix ; le référent choisit « Poursuivre à ce prix ». Les règles d'absence (75 %) et d'attente sont écrites avant sa réponse.
3. La société indique le voyageur : nom, téléphone facultatif. Modifiable jusqu'au départ du chauffeur, qui est prévenu.
4. L'administrateur choisit les adresses exactes et crée la course, au prix du devis, une seule fois.
5. La course est au nom d'XCELL (son compte doit être un chauffeur vérifié). Elle se fait ou se partage comme les autres.
6. Le référent suit la course et récupère la facture. Le réservant voit l'état et le chauffeur, jamais le prix.

## Relevé mensuel (0097)
Onglet « Relevé », référents seulement : courses faites du mois, total par centre de coûts, détail, PDF et CSV. Une absence facturée compte pour ce qui reste dû. Recalculé à chaque ouverture à partir des réservations ; ce n'est pas une facture.

## Alertes (0098)
L'administrateur est prévenu, dans la cloche et sur son téléphone : nouvelle demande, devis accepté ou décliné, voyageur indiqué quand il manquait. L'accueil compte ce qui l'attend.

## Limites
- Une facture par course pour l'instant. La facture mensuelle groupée attend l'avis du comptable (numérotation, TVA).
- Aucun e-mail à la société.
- Une course annulée ne se recrée pas : la société refait une demande.

## Vérifications
SQL `0096_business_booking.sql`, `business-booking.test.ts`, parcours complet joué en local (référent, réservant, administrateur).
