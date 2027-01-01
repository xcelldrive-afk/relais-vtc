# Préparation au lancement Relais VTC — 1er janvier 2027

## Lecture, pas activation
Le tableau admin /admin/pilote distingue la présence de tables et fonctions, les réglages présents, les manques et les essais non vérifiés. Il ne valide aucun compte, ne produit aucun trajet, n'envoie rien et n'active aucun paiement. Il ne remplace ni les tests en environnement jetable ni une recette de bout en bout sur un téléphone. La configuration de production doit être auditée séparément.

Contrôle Vercel en lecture seule le 1 janvier : le domaine public et www pointent encore sur la version commerciale précédente ; l'alias pilote pointe sur la version de test précédente. Aucune publication durant le blocage de quota. Les noms de variables de production ont été listés sans déchiffrement : les cinq réglages NEON_STORAGE_* nécessaires au stockage privé ne sont pas déclarés en production. Leur absence est un blocage pour les pièces justificatives, pas une preuve de défaut du code. Les noms Brevo, Routes/Maps, Sentry et Auth sont déclarés ; leurs valeurs, quotas et livraisons n'ont pas été vérifiés.

## Ordre de validation
1. Préversion isolée : vérifier la révision Git exacte, le résultat de compilation et les nouvelles migrations. Préparer une sauvegarde de la base test, répéter la migration avec rollback, appliquer uniquement à la base pilote identifiée. Vérifier l'alias et les comptes conservés avant de proposer un test.
2. Enveloppe commerciale : contrôler le formulaire de réservation avec un passager fictif, prix et trajet aller/retour, correction d'adresse, confirmation et reprise après coupure, annulation et reçu. Vérifier indépendamment l'isolation des comptes et des contacts.
3. Chauffeur et administration : inscription et vérification de pièces, sélection des offres, gestion de course et annulation. Aucun test de notification à un chauffeur réel sans accord préalable, GPS actuel et dispositif de test isolé.
4. Intégrations : stocker et lire une pièce fictive dans un seau privé de test, recevoir un e-mail de test, examiner quotas/erreurs de transport et appel de routage. La présence d'un réglage n'est pas une validation du fournisseur.
5. Application mobile : contrôler package et environnement distincts, signature, installation physique, autorisations GPS/notifications. Google Play et Apple Developer en cours ; l'inspection de l'appareil et les comptes développeurs ne sont pas confirmés par le code.
6. Mise en service : pièces pro et assurances, conditions légales, sauvegarde et vérification du déploiement commercial, migration distincte autorisée. Garder le paiement réel désactivé jusqu'à validation séparée ; confirmer les conditions du premier trajet commercial et plan de retour arrière.

Le contrôle `pnpm --filter @relais/web production:check` est une vérification de réglages sans réseau. Il échoue si le stockage est incomplet, si la base déclarée cible relais_pilote ou si un réglage de pilote mobile/GPS est présent. Il ne valide pas les valeurs ni les accès effectifs aux services.

## Raccordement du stockage privé de test
Le coffre vide `relais-vtc-pilote-prive` (visibilité Private) a été créé avec accord explicite le 1 janvier dans le projet Neon séparé `relais-vtc-pilote`. Région AWS Europe (Francfort). La branche racine de ce projet de test s'appelle « production » dans la console, mais elle n'est pas le projet commercial. Aucune pièce déposée ni configuration commerciale modifiée.

Neon Object Storage gère les opérations S3 utilisées ici, avec adressage de type path-style ; le plan Free inclut 5 Go de stockage par projet et 5 Go de transfert public mensuel partagé avec les autres services. Voir https://neon.com/docs/storage/overview et https://neon.com/docs/introduction/plans.

Le 1 janvier, l’origine HTTPS de la branche isolée et la région ont été vérifiées dans la console Neon. Une clé de branche dédiée au stockage (storage:read et storage:write uniquement, expiration 1 avril 2027) a été créée. Les sept réglages ci-dessous ont été enregistrés uniquement pour la Preview de release/pilote-chauffeurs-v1 ; les deux secrets sont de type Secret, sans copie dans Git. Aucun déploiement n’a été relancé.
- `NEON_STORAGE_ENDPOINT` et `RELAIS_PILOT_STORAGE_ENDPOINT` : même origine de stockage de branche, sans chemin ni identifiants.
- `NEON_STORAGE_REGION` : région AWS correspondant à l'endpoint, telle qu'indiquée par Neon.
- `NEON_STORAGE_BUCKET` et `RELAIS_PILOT_STORAGE_BUCKET` : nom exact du coffre privé.
- `RELAIS_PILOT_STORAGE_ACCESS_KEY_ID`, `RELAIS_PILOT_STORAGE_SECRET_ACCESS_KEY` : paramètres sensibles exclusivement du pilote. Les anciens `NEON_STORAGE_ACCESS_KEY_ID` et `NEON_STORAGE_SECRET_ACCESS_KEY` doivent rester vides dans cette branche ; aucune récupération de secours depuis les réglages génériques. Pas de valeur dans Git, le chat ou les journaux. Prévoir un renouvellement contrôlé de la clé avant expiration.

Le service refuse un stockage hors branche Preview autorisée, une origine inattendue ou non TLS, une région divergente ; la production refuse explicitement le coffre et le host pilote connus. Une configuration complète n'est pas une preuve d'accès. Après compilation, tester avec un objet aléatoire synthétique dans un chemin de recette distinct (lecture anonyme refusée, taille et empreinte attendues, lecture signée, suppression vérifiée, accès d'un autre compte refusé) ; ne jamais utiliser une vraie pièce professionnelle lors de ces essais. Le stockage commercial reste à configurer séparément après validation.

La recette administrateur explicite de /admin/pilote crée un unique objet synthétique de 32 octets sous __recette/coffre, contrôle la lecture exacte, le refus anonyme, la lecture signée et vérifie la suppression par une lecture autorisée retournant 404 NoSuchKey/NotFound. Le résultat ne valide pas l'autorisation métier entre chauffeurs ; si le nettoyage n’est pas confirmé, inspecter uniquement le dossier de recette avant de relancer. Aucune vraie pièce n'est soumise et aucun accès à la production n'est possible par cette action.

## Justificatifs chauffeurs
La lecture des cartes VTC et permis passe par le serveur authentifié, via la politique SQL propriétaire/administrateur, sans délivrer d’URL signée à un client. La taille réelle et le type de fichier sont vérifiés avant le téléchargement en pièce jointe. L’accès anonyme ou à une pièce d’un autre chauffeur doit être refusé. Les fixtures SQL 0022 et 0070 sont exécutées sur les migrations isolées et sur le schéma final. Le dépôt de documents chauffeur sur le pilote nécessite une activation distincte `RELAIS_PILOT_DRIVER_DOCS=1` après la recette du coffre ; le dépôt véhicule est déjà protégé par son interrupteur dédié. Ne transmettre aucune vraie pièce pendant les tests.
