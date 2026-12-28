# Préparer la vraie version

État au 27/12/2026 : la vraie base (projet Neon `relais-vtc`, branche `main`, base `relais`) contient toutes les tables de l'appli (migrations 0001 à 0114, sauf 0111, réservée par la PR #159) et aucune donnée. Les comptes sont activés, inscriptions fermées. Le site `relais-vtc.fr` montre encore l'ancienne page : réglages posés dans Vercel le 27/12/2026 (adresse, comptes, clés de connexion et d'alertes, Brevo), rien de publié. Restent `DATABASE_URL` vers `main`, `RELAIS_INVITES`, `RELAIS_APP_COMPLETE` et le stockage.

Chaque étape se fait avec l'accord de Mehdi.

Le site public est construit depuis `main`, en retard sur `release/pilote-chauffeurs-v1`, la branche de travail. La fusion vers `main` se fait après l'étape 6 et avant l'étape 7.

1. **Nom de domaine** : `relais-vtc.fr` acheté chez OVH et ajouté au projet Vercel le 27/12/2026 (`www` redirige). Zone DNS réglée le même jour. `NEXT_PUBLIC_SITE_URL` posé.
2. **Base** : fait le 27/12/2026 avec `apps/web/scripts/install-database.mjs`, d'abord sur la copie `essai-installation`, puis sur `main`. 112 migrations, 88 tables, toutes avec leurs règles de sécurité, 320 fonctions identiques entre la copie et `main`. Rien n'a été copié du pilote. Toute migration suivante devra aussi être appliquée à `main`, avec l'accord de Mehdi. La 0114 l'a été le 27/12/2026, après un essai sur la copie ; fonctions identiques à celles du pilote.
   Test 0007 en échec pendant l'installation : il utilise `vat_regime`, colonne créée par la 0008. C'est l'ordre du test, pas la migration.
3. **Comptes** : Neon Auth activé sur `main` le 27/12/2026. `https://relais-vtc.fr` autorisé, `localhost` refusé, inscriptions par mot de passe fermées, `NEON_AUTH_BASE_URL` et `NEON_AUTH_COOKIE_SECRET` posés. Reste à faire : `RELAIS_INVITES`, rouvrir les inscriptions pour l'invité, et faire viser `main` à `DATABASE_URL` (elle vise encore `dev`). Avant d'inviter d'autres chauffeurs : remplacer l'expéditeur et la connexion Google partagés de Neon par ceux de Relais VTC.
4. **Photos et justificatifs** : espace de stockage privé, quatre réglages `NEON_STORAGE_*`.
5. **E-mails** : compte Brevo, domaine d'envoi vérifié (SPF, DKIM), puis `BREVO_API_KEY` et `NOTIFY_FROM_EMAIL`.
6. **Notifications du téléphone** : nouvelle paire de clés `RELAIS_VAPID_*`, créée pour la production.
7. **Appli complète** : `RELAIS_APP_COMPLETE=1`, seulement une fois toutes les migrations appliquées. Sans ce réglage, la vraie version montre l'ancienne interface, sans espace passager.
8. **Contrôle** : `node scripts/check-production.mjs` depuis `apps/web`, avec les réglages de production. Il affiche ce qui manque, sans montrer de valeur, et refuse une clé Stripe ou un réglage du pilote.
   Planifier aussi `/api/cron/relances` toutes les 5 minutes (voir [demande-sans-reponse.md](demande-sans-reponse.md)).
9. **Premier compte** : fait. Mehdi est inscrit, sa fiche est remplie (véhicule, tarifs, ville) et il est administrateur depuis le 28/12/2026. Reste à valider sa fiche depuis **Administration → Chauffeurs**.
10. **Essai réel** : une réservation par Mehdi, avec e-mail reçu, confirmation, puis annulation.
11. **Ouverture** : `RELAIS_SITE_OUVERT=1` retire le bandeau « Version de test ». Puis suivre [lancement-nantes.md](lancement-nantes.md).

## Essai privé (avant l'ouverture)
Vraie version publiée sans `RELAIS_SITE_OUVERT=1` (`lib/private-access.ts`) :
- Bandeau « Essai privé. Aucun paiement en ligne : la course se règle directement au chauffeur. »
- Seules les adresses de `RELAIS_INVITES` (séparées par des virgules) peuvent créer un compte ou se connecter. Liste vide : personne.
- Un compte créé autrement (code par e-mail, Google, adresse directe du fournisseur) n'ouvre aucun espace.
- Les clients peuvent réserver sans compte sur la page d'un chauffeur. Depuis le 28/12/2026, le site est proposé aux moteurs (`RELAIS_INDEXATION=1`), à la demande de Mehdi. Pour revenir en arrière : retirer ce réglage et republier. Le fichier `.txt` à la racine de `public/` est la clé IndexNow (Bing, Yandex…) : publique par nature, elle prouve seulement que le site est le nôtre. Nantes et ses gares restent hors des moteurs tant qu'aucun chauffeur n'y est réservable.
- Inviter des chauffeurs : **Administration → Inviter des chauffeurs** (migration 0115). Un lien a de 1 à 100 places et dure 7, 14 ou 30 jours ; il s'envoie par WhatsApp ou se copie, et se coupe à tout moment. Une adresse e-mail prend une place.
- **Comptes chauffeurs ouverts à tous** : `RELAIS_COMPTES_OUVERTS=1`, puis republier. Plus d'invitation pour s'inscrire côté chauffeur ; passagers et entreprises restent sur invitation à l'inscription. Un compte sans adresse e-mail confirmée n'ouvre rien. La fiche reste « à vérifier » avant toute course, le bandeau et l'absence de paiement en ligne ne changent pas. Limites : cinq créations par visiteur et trois codes renvoyés par adresse, par dix minutes. Pour refermer : retirer le réglage et republier ; les comptes non invités ne peuvent alors plus entrer.
- Avant d'ouvrir à tous : les codes doivent partir de l'adresse Relais VTC (Neon Auth, fournisseur d'e-mails), pas de l'expéditeur partagé de Neon.
- Le lien permet seulement de créer un compte : la fiche reste « à vérifier » (carte VTC, assurance) avant toute course.
- Couper un lien ne ferme pas les comptes créés : suspendre le chauffeur depuis **Chauffeurs**.
- Avant d'envoyer un lien pour de vraies courses : déclaration de centrale de réservation et assurance RC pro de cette activité, à faire confirmer par un avocat.

## Pages légales (27/12/2026)
- Identité de l'éditeur : une seule source, `apps/web/src/lib/legal.ts`. SIREN, SIRET, TVA et adresse vérifiés (clés de contrôle et registre officiel). Le n° au registre VTC est celui donné par Mehdi, non vérifié.
- `/cgu` : conditions côté client. Elles décrivent ce que l'appli fait ; les délais et montants viennent du code. Si une règle change (annulation 2 h, ordre d'affichage, avis), relire cette page.
- À compléter avant l'ouverture : déclaration de centrale de réservation, médiateur de la consommation, transferts hors UE. L'adresse contact@relais-vtc.fr doit exister et être lue. Vercel ne publie pas de téléphone : seul son e-mail est affiché.
- À faire rédiger par un juriste : contrat avec les chauffeurs et les partenaires. Le rôle d'intermédiaire n'efface pas la responsabilité d'une centrale envers le client (article L3142-3 du Code des transports).

Aucun paiement en ligne à l'ouverture : le client règle le chauffeur directement, jusqu'à la validation juridique.

## Pilote et appli complète
Deux réglages séparés (`lib/pilot-config.ts`) :
- `isDriverPilot` : environnement de test. Bandeau, règlements simulés, clés de test, protections. Jamais en production.
- `hasFullApp` : interface et fonctions actuelles. Toujours sur le pilote, et ailleurs avec `RELAIS_APP_COMPLETE=1`.

Une nouvelle fonction utilise `hasFullApp`. `isDriverPilot` sert seulement à ce qui ne doit pas exister en vrai.

Restent fermés en vraie version, faute de fournisseur ou d'accord : règlement en ligne, connexion par SMS, lien magique, recherche automatique des vols et des trains, dépôt des pièces de véhicule. Les factures gardent la mention « mode test » jusqu'à la validation juridique et comptable.
