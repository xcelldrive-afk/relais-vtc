# Suivi des réservations web côté administration

**Objectif :** suivre le passage d’une demande passager à une course confirmée, puis en cours et clôturée, depuis le tableau administrateur.

- Route privée `/admin/reservations` et accès depuis le tableau admin. Seulement les réservations du parcours web passager ; aucune action de modification.
- Vue sur une fenêtre glissante de 7 jours passés à 30 jours futurs en heure de Paris ; 50 lignes par page. Les compteurs portent sur la fenêtre entière.
- Requête dédiée et refus vérifié au niveau PostgreSQL pour un compte non administrateur. Colonnes minimales : référence, date, statut, entreprise détentrice et entreprise qui assure la course ; ni données passager, ni coordonnées, ni adresse.
- Lot après les PR #6, #7 et #8. Migration additive à appliquer en préproduction seulement avec accord. Aucun déploiement ni recette avec de vraies données dans ce lot.
