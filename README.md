# Relais VTC

Appli d'entraide entre chauffeurs VTC indépendants, éditée par XCELL Cars and Services (Nantes).

- Plan : https://claude.ai/artifact/PJPTjNgXWhptdQTxFznnr7
- Maquette : https://claude.ai/artifact/JRt4w4hwaCrGvkiNaEJPHB
- Règles de travail : [CLAUDE.md](CLAUDE.md)

## Structure

```
apps/web        site, portails et administration (Next.js) — à venir
apps/driver     appli chauffeur (Expo) : position en arrière-plan pendant la course
packages/shared règles partagées (répartition de l'argent, tarifs)
packages/db     schéma Neon, migrations SQL, tests RLS
```

## Démarrer

```
pnpm install
pnpm test
```

Copier `.env.example` en `apps/web/.env.local`. Aucune clé réelle dans le dépôt. Voir [intégrations et mise en service](docs/integrations/pilote-nantes.md).

## Espace chauffeur

- `/inscription` : compte (e-mail, mot de passe), puis `/inscription/code` (code reçu par e-mail).
- `/bienvenue` : fiche du chauffeur (société, ville, téléphone).
- `/connexion` et `/espace` (réservé aux chauffeurs connectés).
- `/espace/tarifs` : grille de prix et options ; `/espace/courses/nouvelle` : nouvelle course (coller une demande, prix selon la grille) ; `/espace/courses` : vues « À venir », « À traiter » (demandes à confirmer, devis en attente ; `?vue=a-traiter`) et « Passées » (historique, 30 par page), recherche par référence, client ou adresse ; `/espace/courses/[id]` : fiche et « Prévenir le client » (WhatsApp, SMS).
- `/espace/courses/[id]/partager` : partager une course (tout le réseau ou un collègue, commission 5 à 20 %) ; `/espace/propositions` : courses proposées par des collègues, à accepter.
- Devis : à la création d'une course, « Le client doit recevoir un devis » la laisse au statut devis. Sur la fiche, « Créer le lien du devis » puis WhatsApp, SMS, e-mail ou copie du lien (valable 48 h, jamais après l'heure de la course ; un nouveau lien désactive l'ancien). Le client ouvre `/devis/<lien>` sans compte et accepte : course confirmée, bon de commande et bon de réservation numérotés (`BC-2026-00001`, `BR-2026-00001`), notification « Devis accepté ». Paiement en ligne (acompte, empreinte) : plus tard, avec Stripe et après la validation juridique.
- Suivi d'une course (fiche) : le chauffeur qui roule appuie sur « Je pars », « Je suis arrivé », « Client à bord », « Course terminée » (ou « Client absent ») ; le détenteur est prévenu à chaque étape. Le détenteur d'une course non partagée appuie sur « Je fais la course ». Seul le détenteur annule (le collègue est prévenu). À « Course terminée » : répartition au registre et factures numérotées (transport du détenteur au client, sous-traitance du collègue au détenteur), en mode test ; la fiche montre l'historique, les documents et « Ton gain ».
- `/espace/facturation` (« Ma facturation ») : adresse, SIRET, registre VTC, régime de TVA (franchise : « TVA non applicable, art. 293 B du CGI » ; assujetti : 10 % et numéro de TVA), véhicule et immatriculation. Le régime décide du taux des prochaines factures.
- Documents en PDF (`/espace/documents/<id>/pdf`, bouton « PDF » sur la fiche) : factures (HT, TVA, TTC, mentions ; fichier Factur-X profil MINIMUM joint) et bons de réservation ou de commande (date de réservation, véhicule, immatriculation, registre VTC). Ce qui manque s'affiche « à compléter » ; « MODE TEST » tant que les paiements réels ne sont pas ouverts. Le collègue ne télécharge jamais la facture du détenteur.
- Page de réservation publique `/<lien-du-chauffeur>` (chauffeur vérifié avec une grille de prix) : le client indique trajet, date (au moins 1 h à l'avance), passagers, bagages et options proposées ; il voit le prix fixe calculé par le serveur, puis envoie nom, téléphone, e-mail facultatif et message. La course est créée « Demande à confirmer » ; le chauffeur reçoit « Nouvelle demande de réservation » et, sur la fiche, confirme, envoie un devis ou refuse. Anti-abus : champ piège, envoi en moins de 3 s refusé, 5 demandes au plus par téléphone et par 24 h. Liens réservés : `espace`, `admin`, `devis`, etc.
- `/espace` (accueil) : « Aujourd'hui » (courses du jour, enchaînements serrés), « À traiter » (demandes de réservation à confirmer, devis en attente, courses proposées), « Ce mois-ci » (courses terminées, facturé TTC), « Pour bien démarrer » (tarifs, facturation, véhicule, agenda ; disparaît quand tout est fait).
- `/espace/partenaires` (« Mes partenaires ») : partenaires apporteurs (hôtel, restaurant, agence, tour-opérateur, guide, secrétariat médical, EHPAD, camping, concession, autre), commission 5 à 15 % (10 % par défaut). Chacun a un lien `/<ton-lien>?p=<code>` et un QR code SVG (`/espace/partenaires/<id>/qr`, `?telecharger=1`) : la page publique affiche « Recommandé par … » et la demande lui est rattachée (notification « via … »). Sur la fiche d'une course, « Apportée par » rattache ou retire un partenaire tant que la course n'est pas close ; la commission est figée par la base. Par mois : courses terminées, chiffre TTC et commission à verser (indicatif, aucun versement dans l'appli). Un partenaire se désactive, il ne se supprime pas. Un code inconnu, désactivé ou d'un autre chauffeur est ignoré. Le partenaire se choisit aussi dans « Nouvelle course » (« Apportée par »). « Relevé du mois » (`/espace/partenaires/<id>/releve?mois=AAAA-MM`, PDF ou `&format=csv`) : courses terminées, montant TTC, taux, commission et total, sans nom ni téléphone de client ; mention « relevé indicatif, ce n'est pas une facture ».
- `/espace/profil` (« Mon profil ») : nom affiché, ville, téléphone, commission par défaut quand tu partages (5 à 20 %, décimales acceptées), lien de la fiche Google (https, domaines Google seulement). Le lien public ne se modifie pas ici.
- `/espace/agenda` (« Mon agenda ») : semaine du lundi au dimanche (`?semaine=AAAA-MM-JJ`, n'importe quel jour de la semaine), courses détenues ou roulées sans les annulées, jours libres, total de la semaine. « Enchaînement serré » quand une course démarre moins de 15 min après la fin estimée de la précédente (durée figée du trajet, 45 min si inconnue). Une course d'un collègue s'affiche « Course d'un collègue » avec ton montant net. « Synchroniser avec ton calendrier » : lien privé d'abonnement (`/api/agenda/<jeton>.ics`, iCalendar) à ajouter une fois dans Google Agenda, l'iPhone, le Mac ou Outlook ; montré une seule fois (seule son empreinte est en base), « Créer un nouveau lien » désactive l'ancien, « Désactiver » le coupe. Le flux couvre 30 jours passés à 365 jours à venir, sans les annulées ; ni téléphone, ni e-mail, ni prix, ni notes ; nom du client seulement pour le détenteur ; une course confiée à un collègue est marquée « Confiée » et ne bloque pas le créneau. Le site de test étant protégé par Vercel Authentication, Google ne peut pas lire le lien d'un aperçu : il marche en production (ou sur un domaine non protégé).
- `/espace/clients` (« Mes clients ») : recherche par nom, téléphone, société ou e-mail ; fiche modifiable (coordonnées, société, notes sans donnée de santé), historique des courses et « Nouvelle course pour ce client » (`/espace/courses/nouvelle?client=<id>`, client déjà choisi). Un client n'est jamais visible d'un collègue et n'est pas supprimé (il reste lié à ses courses et factures).
- `/espace/documents` (« Mes documents ») : documents du mois (fuseau de Paris), factures émises et factures reçues (sous-traitance), totaux HT, TVA et TTC, lien PDF. « Exporter pour mon comptable » télécharge `/espace/documents/export?mois=AAAA-MM` : CSV pour Excel (BOM, « ; », virgule décimale, formules neutralisées).
- `/espace/notifications` (cloche avec le nombre de non lues) : « Nouvelle course disponible », « Ta course a été prise », validation ou suspension de la fiche. Créées par la base (migration 0004). E-mail « Nouvelle course disponible » envoyé par Brevo si `BREVO_API_KEY` et `NOTIFY_FROM_EMAIL` sont définis ; un échec d'envoi ne bloque jamais le partage.
- Variables : `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` (voir `packages/db/README.md`), `BREVO_API_KEY`, `NOTIFY_FROM_EMAIL`, `NEXT_PUBLIC_SITE_URL`.

## Annuaire public et référencement

- `/chauffeurs` (toutes les villes) et `/chauffeurs/<ville>` (ex. `/chauffeurs/nantes`) : chauffeurs vérifiés, listés et réservables en ligne (grille de prix et ville renseignées), via `app.public_directory()`. Villes regroupées sans tenir compte de la casse ni des accents ; une ville inconnue donne une 404. Chaque fiche : nom, véhicule, prix « à partir de » (minimum de course réel), lien vers la page de réservation. Aucune note ni avis, ni téléphone ni adresse. Données structurées ItemList de TaxiService.
- Pages aéroports et gares : `/chauffeurs/<ville>/<lieu>` (ex. `/chauffeurs/nantes/aeroport-nantes-atlantique`, `/chauffeurs/nantes/gare-de-nantes`), liste vérifiée dans `packages/shared/src/hubs.ts` (Nantes, Paris, Lyon, Bordeaux, Toulouse, Marseille, Nice). Une page n'existe que si sa ville a un chauffeur dans l'annuaire. Boutons « Aller à l'aéroport » / « Partir de l'aéroport » : la page du chauffeur s'ouvre avec le lieu déjà rempli (`?vers=<lieu>` ou `?depuis=<lieu>`). Aucune distance ni prix inventé.
- Photos du véhicule : « Ma facturation » > « Photos du véhicule » (6 au plus ; réduites dans le navigateur à 1600 px ; JPEG, PNG ou WebP reconnus à leur contenu ; 4 Mo au plus ; « Mettre en premier », « Retirer »). Stockage Neon, seau privé `vehicle-photos` de la branche dev, variables `NEON_STORAGE_ENDPOINT`, `NEON_STORAGE_REGION`, `NEON_STORAGE_BUCKET`, `NEON_STORAGE_ACCESS_KEY_ID`, `NEON_STORAGE_SECRET_ACCESS_KEY` (aperçus Vercel ; clé lecture-écriture qui expire le 17/12/2027). La photo principale s'affiche sur la page du chauffeur, dans l'annuaire et sur les pages aéroports et gares, par adresse signée d'une heure. Sans ces variables (production aujourd'hui), l'écran indique que l'envoi n'est pas ouvert et les pages s'affichent sans photo.
- Le chauffeur choisit d'apparaître dans l'annuaire (« Mon profil », coché par défaut).
- `/sitemap.xml` (accueil, simulateur, annuaire, villes, pages des chauffeurs, pages légales) et `/robots.txt` (interdit `/espace`, `/admin`, `/api`, `/devis`, `/bienvenue`). Adresse publique : `NEXT_PUBLIC_SITE_URL` (sinon l'adresse Vercel du déploiement).
- Lien « Trouver un chauffeur VTC » en bas de chaque page.

## Retours des testeurs
- En bas de chaque page de l'espace : « Un problème ? Une idée ? Dis-le-nous » ouvre `/espace/retour` avec la page en cours. Type (problème, idée, question) et message ; le testeur retrouve ses messages et les réponses de XCELL.
- Administration > Retours (`/admin/retours`) : nouveaux en tête, auteur, page, date ; « Marquer traité » avec une réponse courte (l'auteur est prévenu). Chaque nouveau retour notifie les administrateurs.

## Sociétés d'assistance (premier volet)
- Administration > Assistance (`/admin/assistance`) : fiche par assisteur (délai de paiement, marge XCELL de 5 à 20 %, frais acceptés, e-mail, notes sur la grille et les plafonds) ; liste des missions avec l'état du paiement (à faire, en attente, en retard, payée) et le total en attente.
- « Nouvelle mission » : assisteur, numéro de dossier (une seule fois par assisteur), montant accordé, bénéficiaire (nom, téléphone facultatif ; aucune donnée de santé), adresses, heure, notes. La mission entre dans les courses de l'administrateur, confirmée ; il la fait ou la partage au réseau (commission = marge de l'assisteur).
- À la fin : facture de transport adressée à « assisteur · dossier N » ; le collègue qui a roulé facture la sous-traitance à XCELL. « Noter le paiement » : le collègue est prévenu que sa part est due (aucun virement réel en mode test). La fiche de course montre la mission (et, pour le collègue, si l'assisteur a payé).
- Pas de lien de suivi pour une mission pour l'instant. Plus tard : mode urgence (proposition aux chauffeurs les plus proches et alerte si personne n'accepte), dépassements avec accord de l'assisteur, SMS au bénéficiaire.

## Publications de la semaine
- `/espace/publications` : 4 publications (cette semaine et les 3 suivantes) pour les réseaux sociaux ou la fiche Google, avec la société, la ville, le véhicule s'il est renseigné et le lien de la page. Six thèmes qui tournent d'une semaine à l'autre (gare et aéroport, prix connu avant de réserver, soirées, déplacements professionnels, suivi de course, présentation). Bouton Copier. Aucune note ni aucun prix inventé.

## D'où viennent mes courses
- « Mes chiffres » : tableau des courses terminées sur 12 mois par origine (Mes clients, Ma page de réservation, QR code des cartes de visite, Partenaires apporteurs, Plateformes, Courses de collègues), avec le nombre et le montant.
- Le QR code des cartes de visite pointe vers la page avec `?o=qr` ; la demande garde l'origine « qr » (colonne `bookings.channel`, migration 0028). Le lien imprimé en clair reste sans paramètre.

## Prospects et relances
- `/espace/prospects` (« Prospects et relances ») : hôtels, conciergeries, entreprises, agences, restaurants… avec contact, téléphone, e-mail et notes. Relances dues en tête ; le tableau de bord les compte.
- Fiche d'un prospect : message prêt (premier contact, relance à 5 jours, dernière relance à 14 jours) adapté au type d'établissement, avec la société, la ville et le lien de la page du chauffeur ; boutons Copier, E-mail, WhatsApp, SMS ; script d'appel ; « J'ai fait le premier contact / cette relance » fixe la prochaine date. Statut « A dit non » ou « Partenaire » : plus aucune relance. Suppression à tout moment.
- Textes au vouvoiement, sans promesse invérifiable. Plus tard : réécriture personnalisée de chaque message (avec la clé d'IA).

## Cartes de visite et demande d'avis
- `/espace/carte` (« Cartes de visite et QR code ») : planche de 8 cartes 85 × 55 mm à imprimer (société, ville, téléphone, lien court et QR code vers la page de réservation) ; `/espace/carte/qr` télécharge le QR code en SVG. L'en-tête et le pied de page du site disparaissent à l'impression.
- Message « Course terminée » (Prévenir le client, proposé d'office sur une course terminée) : repère `{avis}`, avec le lien de la fiche Google du chauffeur s'il l'a renseignée (Mon profil), sinon le lien d'avis vérifié de Relais VTC. Envoyé à tous les clients, sans tri. Rien pour une course de plateforme ni pour un collègue.

## Pancarte d'accueil
- Sur la fiche d'une course (détenteur, ou collègue qui la fait ; avant l'arrivée du passager) : « Pancarte d'accueil » ouvre `/espace/courses/<id>/pancarte`. Nom du passager en très grand, sur fond blanc, taille adaptée à sa longueur ; en dessous, la société du détenteur (ou le nom de la plateforme). L'écran reste allumé si le navigateur le permet. Le collègue ne voit le nom qu'après avoir accepté la course.

## Désistement et fiabilité
- Un collègue qui a pris une course peut la rendre tant qu'il n'est pas parti et que l'heure n'est pas passée (« Je ne peux plus faire cette course », motif facultatif, case à cocher). La course redevient confirmée chez le détenteur, sans chauffeur ; il reçoit « Course rendue par … » (« Urgent : … » à moins de 24 h) et peut la refaire ou la repartager. Aucune pénalité d'argent.
- Fiabilité sur 12 mois, en faits : courses faites pour des collègues, désistements (dont tardifs), retards (arrivée plus de 10 min après l'heure). Affichée sous « Tes collègues habituels » au partage, sur la fiche quand un collègue a pris la course, et dans « Mes chiffres » pour soi. Lisible des seuls chauffeurs vérifiés.

## Courses des plateformes
- `/espace/courses/plateforme` (« Course d'une plateforme », lien sur l'accueil et dans Mes courses) : course reçue du compte du chauffeur sur Booking.com Taxi, Transferz, Welcome Pickups, Transfeero, GetTransfer, Mozio, Jayride, HolidayTaxis ou une autre plateforme. Référence de la plateforme, montant qu'elle verse au chauffeur (repris tel quel, jamais recalculé avec la grille), trajet, date, passager (nom, téléphone facultatif), notes. « Coller une demande » pré-remplit le formulaire ; les extras vont dans les notes.
- Course confirmée tout de suite ; le passager n'entre pas dans le fichier clients. Une même référence ne s'enregistre qu'une fois par plateforme : un second envoi ouvre la course existante.
- La course entre dans l'agenda, le tableau de bord et les listes (titre : nom de la plateforme). Pas de lien de suivi ni de course retour : le passager passe par la plateforme. Pas de facture au passager ; à la clôture, le registre est écrit (mode test). Partage possible, avec un rappel de vérifier le contrat de la plateforme ; le collègue facture la sous-traitance au détenteur.
- Plus tard : import automatique des e-mails de confirmation, puis API (Booking.com Taxi en premier), avec le compte fournisseur XCELL.

## Avis vérifiés
- Après une course terminée, le client note la course depuis son lien de suivi : 1 à 5 étoiles, commentaire et nom affiché facultatifs, une seule fois, dans les 30 jours. L'avis va au chauffeur qui a roulé, qui est prévenu.
- `/espace/avis` : moyenne, liste ; « Publier mes avis sur ma page » (désactivé par défaut). Publiés : tous les avis non masqués, du plus récent au plus ancien, avec la mention « Avis vérifiés ». Le chauffeur ne peut ni modifier ni supprimer un avis.
- `/admin/avis` : XCELL masque un avis illicite avec un motif journalisé. À faire valider (obligations d'information sur les avis en ligne) avant la mise en production.

## Rappels du soir
- Tâche planifiée Vercel (`vercel.json`) chaque jour à 17:00 UTC (18 h l'hiver, 19 h l'été à Paris) : `/api/cron/rappels`. Notifications dans l'appli : « Demain : N courses · première prise en charge à HH:MM » au chauffeur qui roule ; « Pièce à renouveler » à 30 et 7 jours, « Pièce expirée » le jour même.
- Protégée par `CRON_SECRET` (variable sensible Vercel, aperçus et production) ; sans clé, la route est fermée (503). Relancer ne crée pas de doublon. Les tâches planifiées ne tournent qu'en production.

## Pièces justificatives
- `/espace/pieces` : carte professionnelle VTC, permis, inscription au registre VTC, assurance RC pro, Kbis, carte grise, contrôle technique. PDF, JPEG ou PNG (reconnus à leur contenu), 4 Mo au plus, date de fin de validité facultative. États : à envoyer, en vérification, validée, refusée (avec motif), à renouveler (30 jours), expirée.
- Fichiers dans le stockage privé (`documents-chauffeur/<chauffeur>/…`), ouverts par une adresse signée de 5 minutes, seulement par le chauffeur et par XCELL (`/espace/pieces/<id>`).
- `/admin/chauffeurs/<id>/pieces` : XCELL ouvre chaque pièce, la valide ou la refuse avec un motif ; le chauffeur est prévenu ; chaque décision est journalisée.

## Collègues habituels
- Partager une course > « Un collègue » : les collègues avec qui le chauffeur a déjà travaillé (il leur a confié une course, ou il a pris une des leurs) s'affichent en un geste, avec le nombre de courses. 6 au plus, chauffeurs vérifiés seulement ; la recherche par nom reste disponible.

## Mes messages
- `/espace/messages` : le chauffeur réécrit à sa façon les 6 messages clients (Confirmation, En route, Sur place, Retard, Terminée, Pas disponible), en français et en anglais, avec aperçu sur un exemple fictif. « Revenir au texte par défaut » supprime le message personnalisé.
- Repères autorisés seulement ({salutation}, {heure}, {jour}, {eta}, {lieu}, {vehicule}, {retard}, {suivi}, {pancarte}, {facture}) ; 600 caractères au plus. « Prévenir le client » utilise les messages personnalisés.

## Appli sur l'écran d'accueil
- Manifeste `/manifest.webmanifest` : « Relais VTC », s'ouvre sur `/espace` en plein écran ; raccourcis Nouvelle course, Mon agenda, Courses proposées. Icônes générées au build (`/icon/192`, `/icon/512`, `/icon/maskable`, `/apple-icon`) : « R » blanc sur le vert #0E6B66.
- L'accueil de l'espace explique comment l'ajouter sur iPhone et Android. Pas de mode hors ligne pour l'instant.

## Changer l'heure d'une course
- Fiche de la course > « Changer l'heure » (détenteur, avant le départ). Le prix ne change pas. Le collègue qui fait la course est prévenu (« Heure modifiée ») ; le client voit la nouvelle heure sur son lien de suivi et reçoit le message « Confirmation » que le chauffeur lui envoie.
- Refusé pendant une proposition ouverte aux collègues (ils l'ont évaluée à l'ancienne heure), vers une heure passée, ou une fois la course démarrée. Contrôlé par la base ; chaque changement est journalisé.

## Données personnelles d'un client (RGPD)
- Fiche client > « Données personnelles » : « Télécharger ses données (JSON) » (droit d'accès : coordonnées, notes, courses) et « Effacer ses données » (droit à l'effacement, case à cocher).
- L'effacement remplace le nom par « Client effacé » et retire téléphone, e-mail, société, notes, passager, messages et notes des courses, et le nom dans les notifications du chauffeur. Les factures et le détail des courses restent 10 ans (obligation comptable). Refusé tant qu'une course est en cours ou à venir. Journalisé.

## Mes chiffres
- `/espace/chiffres` (lien depuis l'accueil) : le mois en cours (courses terminées, facturé, gagné en partageant, dû aux partenaires, avec l'écart sur le mois précédent), un histogramme du facturé sur 12 mois et le tableau détaillé avec le total sur 12 mois.
- Facturé = les factures émises par le chauffeur ; partage = sa commission sur les courses confiées, après frais de carte et 5 % de plateforme ; partenaires = commissions figées des courses apportées. Mois à l'heure de Paris.

## Absences du chauffeur
- « Mon agenda » > « Mes absences » : premier et dernier jour (jours entiers, heure de Paris), motif facultatif visible du chauffeur seul. 3 mois au plus par absence ; « Retirer » pour l'annuler.
- Pendant une absence, la page de réservation refuse l'estimation et la demande (« Le chauffeur n'est pas disponible à cette date »), contrôle fait sur le serveur. Le motif n'est jamais montré au client.
- L'agenda marque les jours d'absence. Le chauffeur peut toujours créer une course lui-même.

## Espace partenaire (lien secret)
- Sur la fiche d'un partenaire, « Créer son lien d'accès » donne une adresse `/partenaire/<jeton>` à lui envoyer. Pas de compte à créer.
- Le partenaire y voit son lien de réservation et son QR code, ses courses du mois (date, référence, état, montant), sa commission sur les courses terminées, et télécharge son relevé (PDF ou CSV). Jamais le nom ni le téléphone des clients. Page non indexée.
- « Nouveau lien » rend l'ancien inutilisable ; « Fermer l'accès » le coupe ; un partenaire désactivé ne voit plus rien. Chaque ouverture ou fermeture est journalisée.

## Course retour et « Refaire cette course »
- Sur la fiche d'une course qu'il détient, le chauffeur a deux boutons : « Créer la course retour » (départ et arrivée inversés, heure proposée : aller + 3 h) et « Refaire cette course » (même jour de la semaine et même heure, première semaine au moins 2 h dans le futur).
- Le formulaire « Nouvelle course » arrive rempli : adresses, passagers, bagages, véhicule, options encore proposées, client, partenaire. L'heure est marquée « À vérifier » ; le prix est recalculé avec la grille du jour ; rien n'est créé avant l'enregistrement.
- Coller une demande garde le client déjà choisi si le message ne donne ni nom ni téléphone.

- Client régulier : à la création d'une course confirmée, « Répéter chaque semaine » crée jusqu'à 12 courses (même jour, même heure de Paris). Chaque course a son prix figé, sa référence, sa fiche et son lien de suivi ; renvoyer le formulaire ne crée pas de doublon.
## Suivi de la course par le client
- Chaque course a un lien secret `/suivi/<jeton>` (24 caractères, généré par la base, non modifiable par le chauffeur). Le client le reçoit après une demande en ligne (bouton « Suivre ma demande ») et dans les messages « Confirmation » et « Je suis en route » que le détenteur envoie depuis la fiche de la course.
- La page montre l'état de la course (vouvoiement), l'heure, les adresses, le prix, le chauffeur qui roule, son téléphone et, dès l'acceptation, la plaque. Jamais le téléphone ni l'e-mail du client, ni la commission. Page non indexée (`/suivi` exclu dans robots.txt).
- Annulation gratuite en ligne jusqu'à 2 h avant la prise en charge : offres ouvertes retirées, détenteur prévenu (« Course annulée par le client »), collègue prévenu, action journalisée. Ensuite, le client appelle le chauffeur.
- Seul le détenteur de la course voit le lien de suivi dans son espace.

## Administration XCELL

- `/admin` (« Vue d'ensemble ») : chauffeurs à vérifier, vérifiés, suspendus, offres ouvertes ; par mois (fuseau de Paris) : nouveaux chauffeurs, courses, courses terminées, chiffre TTC, courses partagées, frais de plateforme (5 % après frais Stripe, mode test), demandes en ligne, partenaires actifs, courses apportées. Chiffres calculés par `app.admin_overview` (réservée aux administrateurs).
- Lien public d'un chauffeur : « Changer le lien public » sur sa fiche (`/admin/chauffeurs`). L'ancien lien redirige (308) vers le nouveau, le code partenaire suit, et reste réservé à ce chauffeur ; le chauffeur est prévenu (« Ton lien de réservation a changé ») et le changement est écrit au journal.

- `/admin/chauffeurs` : chauffeurs à vérifier, vérifiés, suspendus. Boutons « Valider », « Suspendre », « Remettre en attente », avec une note facultative. Chaque changement est écrit dans `app.audit_logs` et le chauffeur reçoit une notification. Chaque nouvelle inscription envoie aux administrateurs « Nouveau chauffeur à vérifier » (cloche), qui passe en lue dès que le chauffeur est validé ou suspendu. Un chauffeur non vérifié ou suspendu ne voit pas les offres et ne peut pas en accepter.
- Réservé aux comptes dont `app.profiles.role = 'admin'` ; tout autre compte reçoit « introuvable » (404) et la base refuse les fonctions d'administration.
- Donner le rôle (une fois, sur la branche voulue, avec l'accord de Mehdi) : `UPDATE app.profiles SET role = 'admin' WHERE email = '<adresse>';`
- `/admin` montre aussi les 12 derniers mois : histogramme des courses terminées et tableau (courses, chiffre TTC, frais de plateforme, nouveaux chauffeurs, demandes en ligne), chaque mois cliquable.

## Pilote : retrouver un trajet déjà effectué
Dans « Mes réservations » → « Historique », une course terminée non remplacée propose « Réserver à nouveau » ou « Réserver le retour ». Le compte vérifié relit seulement ses propres courses et utilise le chauffeur référent actuel. Les adresses sont préremplies comme texte à confirmer, dans le sens choisi ; aucune recherche externe n'est lancée avant interaction sur les champs. Nouvelle date, nouveaux choix et nouveau prix sont requis ; la demande n'est créée qu'à l'envoi explicite. Aucun ancien paiement, tarif, chauffeur assigné, contact, ou commission ne sont réutilisés. Aucun changement de schéma.
