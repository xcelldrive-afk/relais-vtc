# Mise à jour isolée du pilote Relais VTC
## Situation et décision
La Preview vérifiée le 23 décembre 2026 sert encore le commit e76016d. La base pilote distincte `relais_pilote` a reçu les migrations 0062–0063 ; les lots 0064–0077 sont prêts en code. La production, les branches main et Claude ne font pas partie de cette opération. **La préparation locale n'est pas une autorisation de migration ou de déploiement.** Demander et enregistrer l'accord spécifique de Mehdi pour ce lot de 14 migrations et une Preview à partir du commit pilote exact.
## Lot à vérifier
- 0064–0068 : checkout Stripe TEST, reprise, obligation de paiement désactivée par défaut, lecture et rapprochement admin, simulation des commissions.
- 0069–0072 : véhicules, justificatifs privés, revue documentaire, entretien.
- 0073–0077 : équipes, délégation, partage consenti, propositions internes et suivi personnel des créneaux.
- Le manifeste SHA-256 est fixé dans `apps/web/scripts/prepare-pilot-0064-0077.mjs`. Un fichier différent, un objet manquant dans un lot partiel, une mauvaise base ou un contrôle final incomplet bloque l'opération.
## Recette locale sans aucune connexion externe
Le module n'ouvre aucune connexion ; il n'est pas un CLI et n'est pas exécuté au build. Les 14 migrations sont lues et comparées à leurs empreintes. L'exécuteur injectable contrôle la baseline et le nom de base, verrouille les tables historiques et compare leurs nombres et empreintes de lignes en transaction, sans imprimer leur contenu. Les nouvelles tables restent sans accès direct app_user, les déclencheurs et index uniques critiques doivent être actifs/valides, et l'obligation de paiement doit rester fausse. Le mode répétition annule la transaction ; toute erreur avant validation entraîne rollback, et toute réponse COMMIT incertaine exige un contrôle de catalogue sans relance.
```sh
node --test apps/web/scripts/prepare-pilot-0064-0077.test.mjs
# Installer PGlite uniquement dans un répertoire temporaire, hors dépendances applicatives.
npm install --prefix /tmp/relais-rehearsal --no-save --no-audit @electric-sql/pglite@0.6.4
node apps/web/scripts/rehearse-pilot-0064-0077.pglite.mjs /tmp/relais-rehearsal/node_modules/@electric-sql/pglite
pnpm -r test
pnpm --filter @relais/web pilot:check
pnpm -r typecheck
```
Le script PGlite crée une base locale jetable nommée relais_pilote, prépare 0001–0063 avec des données fictives, vérifie un lot partiel, répète 0064–0077 avec rollback intégral, applique uniquement dans cette base locale, vérifie le rejeu, la conservation de données et les droits. Les fixtures SQL 0064–0077 sont ensuite exécutées dans une autre base locale vide. Les fonctions géographiques sont simulées, donc ni PostGIS réel, ni réseau, ni accès authentifié à Neon ou Vercel ne sont validés par cet essai.
## Étapes futures, uniquement après accord explicite
1. Confirmer le commit de référence de la branche release/pilote-chauffeurs-v1 et les 14 empreintes ; vérifier configuration de l'environnement Preview et destination exacte du projet Neon isolé, sans exposer de secrets. Maintenir Stripe réel et test, SMS, lien magique, e-mails transactionnels, justificatifs stockage et tâches automatiques désactivés. Ne jamais modifier main ni la production.
2. Préparer une exécution distincte, non automatique, avec une connexion créée seulement depuis le résultat de la validation de destination ; aucune modification d'un buildCommand permanent. Après confirmation du propriétaire, répéter sur la base pilote dans une transaction annulée, vérifier résultat, puis appliquer le lot autorisé. Si une migration ou le COMMIT est incertain, arrêter et contrôler le catalogue, sans relancer.
3. Vérifier la préservation des fiches, courses, clients, documents et registre ; vérifier les marqueurs 0064–0077 et la politique de paiement inactive. Publier exclusivement un nouveau déploiement Vercel **Preview** à partir du commit autorisé. Confirmer cible non-production, commit, état READY, noindex et protection Vercel. Ne pas désactiver la protection et ne pas créer de lien public d'administration. N'ajouter aux redirections Auth de test que l'origine nécessaire à cette Preview.
4. Recette authentifiée avec compte de test autorisé : inscription/connexion chauffeur, réception du code e-mail de test, accueil chauffeur, lien d'invitation et parcours passager, demande fictive Gare de Nantes → Aéroport Nantes Atlantique, vérification de la demande dans « À traiter », vue admin réservée, refus hors rôle et séparation de deux chauffeurs/clients. Tester réception réelle du code et session distinctement du simple affichage de la page. Contrôler navigation sur iPhone/Android/ordinateur, reprise après erreur et états sans donnée. Ne saisir ni coordonnées réelles ni justificatif réel. Une demande n'est pas une course confirmée.
5. Les flux Stripe, Brevo, Google Routes/Places, stockage et SMS qui n'ont pas de configuration de test propre restent inactifs ; conserver le repli IGN et la connexion existante. Ne pas activer automatiquement le paiement obligatoire, ne pas effectuer de paiement/transfert, ne pas déclencher de vrais messages. Vérifier les flux sandbox séparément lorsque les prérequis sont autorisés et disponibles.
6. Communiquer l'état vérifié et les liens protégés à Mehdi. Ne pas annoncer une connexion réparée ni un déploiement testé avec compte réel sans preuve.
