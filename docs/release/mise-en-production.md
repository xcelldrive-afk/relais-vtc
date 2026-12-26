# Préparer la vraie version

État lu le 25/12/2026 : la vraie base (projet Neon `relais-vtc`, branche `main`, base `relais`) est vide. Aucune table de l'appli, seulement PostGIS et pgcrypto. Le site `relais-vtc.vercel.app` n'a ni comptes, ni stockage, ni e-mails.

Chaque étape se fait avec l'accord de Mehdi.

Le site public est construit depuis `main`, en retard sur `release/pilote-chauffeurs-v1`, la branche de travail. La fusion vers `main` se fait après l'étape 6 et avant l'étape 7.

1. **Nom de domaine** : l'acheter, le relier à Vercel, puis `NEXT_PUBLIC_SITE_URL`.
2. **Base** : appliquer les migrations 0001 à la dernière, dans l'ordre, sur une branche d'essai puis sur `main`. Ne rien copier du pilote : ses courses sont fictives. Vérifier que les règles de sécurité sont actives sur toutes les tables.
3. **Comptes** : activer Neon Auth sur `main`, ajouter le domaine de confiance, puis `NEON_AUTH_BASE_URL` et `NEON_AUTH_COOKIE_SECRET` (32 caractères au moins, différent du pilote).
4. **Photos et justificatifs** : espace de stockage privé, quatre réglages `NEON_STORAGE_*`.
5. **E-mails** : compte Brevo, domaine d'envoi vérifié (SPF, DKIM), puis `BREVO_API_KEY` et `NOTIFY_FROM_EMAIL`.
6. **Notifications du téléphone** : nouvelle paire de clés `RELAIS_VAPID_*`, créée pour la production.
7. **Appli complète** : `RELAIS_APP_COMPLETE=1`, seulement une fois toutes les migrations appliquées. Sans ce réglage, la vraie version montre l'ancienne interface, sans espace passager.
8. **Contrôle** : `node scripts/check-production.mjs` depuis `apps/web`, avec les réglages de production. Il affiche ce qui manque, sans montrer de valeur, et refuse une clé Stripe ou un réglage du pilote.
   Planifier aussi `/api/cron/relances` toutes les 5 minutes (voir [demande-sans-reponse.md](demande-sans-reponse.md)).
9. **Premier compte** : Mehdi s'inscrit, passe administrateur, remplit sa fiche (véhicule, tarifs, ville).
10. **Essai réel** : une réservation par Mehdi, avec e-mail reçu, confirmation, puis annulation.
11. **Ouverture** : `RELAIS_SITE_OUVERT=1` retire le bandeau « Version de test ». Puis suivre [lancement-nantes.md](lancement-nantes.md).

Aucun paiement en ligne à l'ouverture : le client règle le chauffeur directement, jusqu'à la validation juridique.

## Pilote et appli complète
Deux réglages séparés (`lib/pilot-config.ts`) :
- `isDriverPilot` : environnement de test. Bandeau, règlements simulés, clés de test, protections. Jamais en production.
- `hasFullApp` : interface et fonctions actuelles. Toujours sur le pilote, et ailleurs avec `RELAIS_APP_COMPLETE=1`.

Une nouvelle fonction utilise `hasFullApp`. `isDriverPilot` sert seulement à ce qui ne doit pas exister en vrai.

Restent fermés en vraie version, faute de fournisseur ou d'accord : règlement en ligne, connexion par SMS, lien magique, recherche automatique des vols et des trains, dépôt des pièces de véhicule. Les factures gardent la mention « mode test » jusqu'à la validation juridique et comptable.
