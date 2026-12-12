# packages/db — base de données Neon

Projet Neon **relais-vtc** (région AWS Francfort, PostgreSQL 17, base `relais`).
Branche `main` = production future. Branche `dev` = essais. Une branche par aperçu Vercel.

## Contenu

- `migrations/` : fichiers SQL appliqués dans l'ordre. Ils sont la source de vérité du schéma.
- `tests/` : scénarios SQL sur données fictives. Chaque test se termine par `TESTS_OK`, ce qui annule toutes ses écritures.

## Règles

- Une migration est testée sur une branche Neon avant d'aller sur `main`, et `main` ne change qu'avec l'accord de Mehdi.
- Les requêtes de l'appli passent par le rôle `app_user`, soumis à la RLS. Avant chaque requête, le serveur
  vérifie le jeton Neon Auth puis exécute, dans la même transaction :
  `SET LOCAL ROLE app_user; SELECT set_config('app.user_id', '<id utilisateur>', true);`
- Les changements sensibles passent par des fonctions : `app.set_booking_status`, `app.accept_share`,
  `app.record_booking_settlement` (serveur uniquement, mode test tant que la validation juridique n'est pas faite).
- Montants en centimes, pourcentages en points de base (500 = 5 %). `app.compute_split` et
  `packages/shared/src/money.ts` appliquent la même formule.
- Une course n'est jamais supprimée (prix figés) : on l'annule.

## État

| Migration | Contenu | Branche dev | Branche main |
|---|---|---|---|
| 0001_socle | chauffeurs, véhicules, tarifs, options, clients, courses, prix figés, partages, statuts, registre, documents, audit, RLS | appliquée, test 0001 vert | pas encore |
