---
name: relais-qualite-technique
description: Vérifier préproduction, performances et accessibilité des parcours Relais VTC ; mesurer et prévenir les régressions.
---

- Exécuter pnpm typecheck, pnpm test et pnpm --filter @relais/web build. Distinguer succès, avertissements, tests non exécutés et résultats réels de CI.
- Utiliser Playwright pour les parcours publics et les deux rôles chauffeur avec des fixtures. Priorité : réservation publique → confirmation → partage → une seule acceptation → course terminée → facture visible par la bonne personne. Tester erreur réseau, double clic, navigation clavier et reduced motion. Aucune réservation réelle.
- Rejouer les tests SQL sur une base de test éphémère, jamais Neon main ; conserver les tests d'isolation et d'idempotence.
- Comparer trois mesures Lighthouse par route publique dans des conditions identiques, utiliser la médiane en laboratoire et séparer TBT de l'INP réel. Objectifs terrain p75 : LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1. Si aucune mesure terrain, écrire « pas de données ».
- Pour toute régression, identifier ressource/interaction responsable avant d'ajouter un script, une police, une animation ou un tag. Charger cartes et widgets au besoin, dimensionner les médias, préserver le rendu serveur du contenu public.
- Publier dans la PR les preuves, tailles de bundles utiles et limites. Pas de déploiement, accès production ou changement de seuil CI global sans validation.
