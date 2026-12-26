# Relais VTC : priorité à l’application web

**Ordre de livraison validé par Mehdi :** les trois parcours web cohérents d’abord, iOS et Android natifs ensuite. Le web reste utilisable au téléphone sans exiger d’installation.

| Espace | Déjà en revue | Lot actuel | Avant ouverture |
| --- | --- | --- | --- |
| Passager | Accueil, disponibilité issue de l’annuaire, demande et suivi (#6). | Préserver le parcours et sa compatibilité avec les API serveur (#7). | Recette mobile web et scénario annulation/relais. |
| Chauffeur | Demandes, agenda, courses, factures et outils d’exploitation. | Prochaine course attribuée, actions prioritaires, navigation et outils regroupés. | Valider deux rôles et deux chauffeurs distincts sur données fictives. |
| Administrateur | Vérification chauffeurs, avis, assistance, retours. | Actions prioritaires visibles avant les indicateurs, navigation responsive. | Valider les garde-fous d’accès et la définition des indicateurs de réservation. |

Les applications natives réutiliseront les états de course, les contrats d’API versionnés et la logique métier, pas les pages web. Aucun changement de rôles, de paiement, de base, d’indexation ni de production dans ce lot. La recette humaine reste reportée.

- [ ] Vérifier que la prochaine course appartient à l’agenda de ce chauffeur et privilégie un trajet déjà engagé.
- [ ] Conserver les liens et autorisations existants des deux espaces privés.
- [ ] Exécuter Vitest, TypeScript, lint et compilation ; ouvrir une revue en brouillon sur une branche séparée.
