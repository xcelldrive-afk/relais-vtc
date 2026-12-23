# Pilote web Relais VTC, première version pour les chauffeurs

La branche `release/pilote-chauffeurs-v1` réunit les changements des PR #6 à #11 sur la base de Claude. Elle ne modifie pas sa branche et n’est pas à fusionner avant la validation du pilote. Aucun lancement iOS/Android.

## Conditions avant de déclencher le déploiement

1. Confirmer le projet Vercel et choisir un aperçu **Preview** avec protection de déploiement. Ne pas promouvoir en production ni changer le domaine existant. L’auto-déploiement de cette branche est désactivé : préparer et déclencher l’aperçu explicitement, après les contrôles ci-dessous.
2. Confirmer ou créer une branche Neon **sans données clients**, avec Neon Auth isolé. Pour un branchement de schéma seul, préparer les quelques profils fictifs nécessaires. Vérifier dans Neon que les connexions SQL et Auth correspondent bien à cette branche et pas à la branche de production. Les migrations 0032 et 0033 doivent être appliquées **sur cette base de test uniquement**, après vérification des versions précédentes.
3. Mettre les valeurs suivantes uniquement dans l’aperçu isolé : `RELAIS_PILOT=1`, `RELAIS_PILOT_DB_HOST`, `RELAIS_PILOT_DB_NAME`, `RELAIS_PILOT_AUTH_URL`, `DATABASE_URL`, `NEON_AUTH_BASE_URL` et un `NEON_AUTH_COOKIE_SECRET` dédié (32 caractères au moins). Si `DATABASE_URL_UNPOOLED` est utilisé, il doit correspondre à la même base. Le build bloque si ces valeurs ne concordent pas. Ne jamais copier d’URL contenant un mot de passe dans le dépôt ou le chat.
4. Ne pas renseigner de clés Stripe, Brevo ou `CRON_SECRET` dans le pilote. Pas de stockage d’identité réel ; si un stockage est exploité, vérifier qu’il s’agit d’un seau de test, puis renseigner `RELAIS_PILOT_STORAGE_BUCKET` avec son nom. Si des variables communes à production et Preview sont héritées, employer un environnement ou projet d’aperçu isolé, sans supprimer ni modifier les paramètres de production.
5. Les intégrations Google Routes, Anthropic et Mistral sont facultatives pour ce premier pilote. En l’absence de clé de test approuvée, vérifier le repli estimatif et la saisie manuelle. Ne pas copier de messages, de vocaux, de justificatifs ni de coordonnées réels.
6. Sur l’URL protégée et non indexable, vérifier l’inscription chauffeur, la connexion, la création d’une course fictive, la liste « À traiter », puis le suivi passager. Tester l’accès admin avec un compte distinct et confirmer qu’un chauffeur ne peut pas accéder à cet espace. Vérifier l’absence de sortie e-mail, de paiement, et l’antidoublon avec deux envois.
7. Vérifier le numéro de version affiché sur l’aperçu. Copier seulement le lien protégé du pilote et le transmettre d’abord à Mehdi, pour qu’il choisisse deux chauffeurs testeurs. Ne pas contacter de chauffeurs sans demande explicite.

## Vérifier l’accès chauffeur sur une nouvelle préversion

- Dans **Neon → Projet relais-vtc-pilote → Settings → Better Auth → Domains**, ajouter l’origine exacte de l’URL effectivement remise aux testeurs (schéma HTTPS, sans chemin ni joker). Ne pas modifier le projet ou la liste de domaines de production.
- Un refus `INVALID_ORIGIN` est une configuration du pilote, pas un problème de mot de passe. Après correction, une tentative avec un compte fictif inexistant doit être refusée pour identifiants invalides, pas pour origine invalide.
- Sur le pilote, l’application demande à Neon d’envoyer le premier code après création du compte. Garder l’envoi fournisseur automatique désactivé sur le projet isolé pour éviter un double envoi.
- Après confirmation du code, le pilote ouvre la fiche uniquement si une session vérifiée du même compte est présente. Sinon, il affiche une confirmation et demande une connexion explicite. Pour un compte encore non vérifié, la connexion explique comment demander un nouveau code. Cette reprise n’authentifie personne à elle seule.
- L’accès Vercel et l’accès chauffeur sont distincts. Vérifier la réception du code sur une boîte de test autorisée, la confirmation, la fiche chauffeur, puis la reconnexion avant d’inviter le groupe. Une page qui s’affiche ne valide pas ces étapes.

## Contrôle administrateur avant l’invitation

Depuis **Administration → Préparation du pilote**, consulte les sept contrôles de présence des fonctions de réservation et de suivi, dont les deux fonctions et la table de protection des doublons (migration 0033). Une présence ne valide ni les droits d'exécution ni un trajet réel. Si un élément manque, ne lance pas l’envoi fictif et vérifie la base isolée. La liste présente au maximum les 50 premières fiches : état de validation, grille ou lien à contrôler, lecture indisponible, page accessible. Aucun lien de test n’est proposé si un contrôle technique manque. Aucun changement de statut, notification, réservation ou paiement ne découle de cet écran. Le test SQL `packages/db/tests/qa_pilot_readiness.sql` vérifie les signatures et le refus d’accès à un simple chauffeur sur une base fictive dédiée, avec annulation finale des écritures (`TESTS_OK`).

## Parcours à donner aux testeurs

- Crée ton compte pilote et ouvre ton espace chauffeur. La carte « Première réservation pilote » précise si XCELL doit valider la fiche fictive, s’il manque la grille de test, ou si la page passager n’est pas accessible. Elle ne modifie aucun statut. Une fiche « verified » avec grille n’est marquée prête qu’après une lecture réussie du profil public.
- Quand elle est accessible, ouvre le lien de test qui préremplit l’aéroport de Nantes. Saisis la gare en départ, une date future et des coordonnées fictives. Vérifie la demande reçue dans « À traiter ». Les cartes et QR pilote restent non téléchargeables tant que ce lien ne répond pas. Les liens absolus du pilote utilisent l’origine Preview, jamais le domaine de production hérité ; ne les distribue pas aux vrais clients.
- Ouvre **Nouvelle course**. Si tu n’as pas encore de grille, renseigne uniquement des tarifs de test : l’application revient à la course après l’enregistrement.
- Crée un trajet fictif **Gare de Nantes → Aéroport Nantes Atlantique**. Utilise uniquement des coordonnées fictives et ne téléverse aucun justificatif réel.
- Vérifie l’affichage du prix, l’état de la course, l’agenda et la liste « À traiter ».
- Utilise **Un problème ? Une idée ? Dis-le-nous**. Indique l’écran, ce que tu as fait et le résultat attendu ; ne joins pas de données clients.

## Reprendre un envoi passager après une coupure

Dans la Preview, simuler uniquement une demande fictive dont la réponse réseau est interrompue au moment de l'envoi. Le pilote conserve le trajet, le prix accepté et les coordonnées dans l’onglet courant, désactive leur modification et propose « Vérifier mon envoi ». Cette action réutilise le même identifiant et exactement les mêmes champs, même si les champs désactivés ne font plus partie du formulaire HTML. Si la demande existe, la base renvoie le même reçu ; sinon elle peut traiter la tentative unique. Un conflit verrouille l’envoi et demande une vérification par le chauffeur. Une erreur de validation certaine autorise en revanche la correction, et un changement de prix exige un nouvel accord. Ne pas recharger, fermer l'onglet ni créer une nouvelle demande après un envoi incertain ; le navigateur ne peut garantir la récupération des coordonnées après fermeture, et aucune donnée n'est enregistrée en stockage local.

## Vérifier le guidage sur téléphone

- Sur la course fictive, choisis « Je fais la course ». Le chauffeur affecté voit ensuite « GPS vers la prise en charge ». Ouvre-le à l'arrêt et vérifie que Google Maps propose la gare, puis reviens à Relais VTC.
- Passe par « Je pars », « Je suis arrivé », puis « Client à bord ». Le bouton doit maintenant ouvrir l'aéroport. Après « Course terminée », il disparaît.
- Sur une course prise par un collègue, le chauffeur détenteur n'a pas le bouton ; le collègue affecté l'a. Aucun nom, téléphone, lien de suivi ou numéro de course n'est prérempli dans Google Maps.

## Recette automatique avant de partager un aperçu

Dans une copie du dépôt sans fichier .env, `pnpm --filter @relais/web pilot:check` compile et démarre Next localement avec une configuration fictive. GitHub exécute aussi ce contrôle pour la branche pilote. Le test ouvre l'accueil, l'inscription, la connexion et le simulateur, vérifie le badge et noindex, ainsi que les messages de reprise de connexion et de confirmation d’e-mail, puis confirme qu'un visiteur sans session est redirigé vers la connexion depuis l'espace chauffeur, ses propositions, l'administration et le dispatch. Aucune inscription et aucune course ne sont créées.

Cette recette ne vérifie ni la protection Vercel ni le mail Neon, et ne remplace pas l'essai complet depuis le téléphone avec un compte chauffeur fictif sur la nouvelle Preview.

### Recherche d’une réservation par référence (lot suivant)
Dans **Mes courses**, saisir la référence exacte affichée sur le reçu passager : la fiche est ouverte quel que soit son statut ou la date, uniquement pour le détenteur ou le chauffeur affecté. Dans **Administration → Réservations web**, la même référence permet de retrouver une réservation page/QR hors de la fenêtre habituelle sans afficher d'adresse, de coordonnées ni de lien de suivi. Appliquer la migration 0050 uniquement à la base pilote avant la recette administrateur. Une base non migrée doit afficher une indisponibilité, jamais un résultat absent trompeur. Vérifier les cas annulé, ancien, futur, manuel, référence inconnue et accès non autorisé.

### Client rattaché et commission par course (première étape)
Le client reste lié à son chauffeur détenteur ; le partage d'une course ne transfère pas la fiche client. Sur une course confirmée, le détenteur choisit explicitement 0 % ou un taux de 5 à 20 % avant de proposer au réseau/à un collègue. La commission est figée dans l'offre, le collègue voit son net après frais même à 0 %. Sur la fiche client, chaque course indique séparément le taux proposé ou fixé. Vérifier la répartition test, les factures test et la confidentialité de la fiche sur deux courses du même client (0 % puis 15 %). Appliquer 0051 uniquement sur le pilote. Pas de paiement réel. À développer ensuite : compte passager avec rattachement vérifié pour les réservations autonomes auprès d'autres chauffeurs et choix explicite avant dispatch central ; l'identification par téléphone ou e-mail non vérifiés ne suffit pas à attribuer un apporteur.

### Ajout direct d’un client
Dans **Mes clients → Ajouter un client**, créer une fiche fictive sans réserver de trajet. Le nom est obligatoire ; coordonnées et société facultatives. La fiche est créée sous le chauffeur authentifié. Une nouvelle soumission identique avec le même identifiant ouvre la fiche existante ; une fiche ressemblante (même nom et téléphone ou e-mail) est signalée sans fusion automatique. Vérifier qu'un autre chauffeur ne voit pas la fiche créée. Un ajout CRM ne donne pas de compte passager ou de droit à commission sur une réservation autonome externe ; le rattachement volontaire au compte vérifié est une étape suivante.

### Répertoire commercial et rattachement volontaire d’un compte passager
Migration 0052 (pilote uniquement). Dans **Mes clients**, le tableau de bord présente tous les clients propres au chauffeur, le volume TTC généré par leurs courses terminées, y compris confiées à un collègue, et les commissions inscrites dans le registre en mode test. Le CA généré ne prouve ni le revenu net ni l'encaissement. Aucun paiement réel attesté. La recherche et les pages de 50 fiches n'altèrent pas les totaux globaux. Sur une fiche, voir ces mêmes indicateurs et le statut du compte passager. Pour inviter, le chauffeur vérifié crée un code aléatoire valable 24 h, le communique lui-même au client ; seul son hash est conservé. Le passager ouvre /passager après connexion et vérification de son e-mail, vérifie le code, voit le nom du chauffeur et confirme volontairement. Le compte ne peut être rattaché à deux chauffeurs en même temps. Le passager peut le dissocier, le chauffeur peut révoquer ; changement ou effacement de l'e-mail CRM révoque le lien et le code. Aucune course, aucun envoi et aucun paiement n'est généré. La réservation autonome liée à cette identité et le choix de commission avant dispatch central restent à intégrer.
