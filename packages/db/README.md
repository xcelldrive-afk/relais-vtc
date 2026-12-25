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
| 0002_client_du_detenteur | une course ne pointe que vers un client du chauffeur qui la détient (les clés étrangères ignorent la RLS) | appliquée le 16/12/2026, test 0002 vert | pas encore |
| 0003_partage | recherche de collègues vérifiés, offres reçues (sans client ni passager), état du partage, contrôle des options à l'acceptation | appliquée le 16/12/2026, test 0003 vert | pas encore |
| 0004_notifications_admin | notifications (nouvelle course disponible, course prise, fiche validée ou suspendue), fonctions d'administration XCELL (`profiles.role = 'admin'`) | appliquée le 16/12/2026, test 0004 vert | pas encore |
| 0005_devis | devis en ligne (lien au jeton haché, 48 h au plus), acceptation par le client, bons de commande et de réservation numérotés sans trou par chauffeur (`BC-2026-00001`, `BR-2026-00001`) | appliquée le 16/12/2026, test 0005 vert | pas encore |
| 0006_alerte_inscription | un nouveau chauffeur prévient les administrateurs (« Nouveau chauffeur à vérifier ») ; l'alerte passe en lue quand il est validé ou suspendu | appliquée le 16/12/2026, test 0006 vert | pas encore |
| 0007_suivi_cloture | notifications à chaque étape de la course (en route, sur place, à bord, terminée, client absent, annulée) ; à la fin : répartition au registre (mode test), facture de transport du détenteur et facture de sous-traitance du chauffeur qui roule, numérotées ; le collègue ne lit plus la facture du détenteur | appliquée le 16/12/2026, test 0007 vert | pas encore |
| 0008_facturation | informations de facturation du chauffeur (adresse, régime et numéro de TVA, registre VTC) et immatriculation ; TVA de chaque facture selon le régime de l'émetteur, figée à l'émission ; `app.document_pdf_data` pour les PDF (même règle de lecture que les documents) | appliquée le 16/12/2026, test 0008 vert | pas encore |
| 0009_reservation_publique | page publique du chauffeur : `app.public_driver` et `app.public_booking_request` (serveur seulement), course « brouillon » avec message du client, prix figé, notification « Nouvelle demande de réservation », 5 demandes au plus par téléphone et par 24 h, liens réservés interdits | appliquée le 17/12/2026, test 0009 vert | pas encore |
| 0010_agenda_abonnement | lien privé d'abonnement à l'agenda : `app.calendar_feeds` (empreinte SHA-256 du jeton seulement, aucun accès direct), `app.create_calendar_feed`, `app.revoke_calendar_feed`, `app.calendar_feed_state` (chauffeur), `app.calendar_feed_rides` (serveur seulement : 30 j passés à 365 j, sans annulées, nom du client pour le détenteur seulement) ; journal `calendar_feed.created` / `.revoked` | appliquée le 17/12/2026, test 0010 vert | pas encore |
| 0011_partenaires | partenaires apporteurs : `app.partners` (RLS « own », pas de suppression, code public de 8 caractères non modifiable, commission 5–15 %), `bookings.partner_id` et `partner_commission_bp` figé par le déclencheur `bookings_partner` (partenaire du détenteur et actif, course non close), `app.public_partner` et `app.public_booking_request` avec `partnerCode` (serveur seulement) | appliquée le 17/12/2026, test 0011 vert | pas encore |
| 0012_admin_vue_ensemble | valeur de notification `account_update` (hors transaction) ; `app.admin_overview(date)` ; `app.driver_slug_history`, `app.admin_set_driver_slug` (ancien lien redirigé et réservé, chauffeur prévenu, journal `driver.slug`), `app.public_slug_redirect` (serveur seulement) ; `admin_list_drivers` renvoie le lien | appliquée le 17/12/2026, test 0012 vert | pas encore |
| 0013_annuaire | `drivers.listed` (oui par défaut, modifiable par le chauffeur) ; `app.public_directory()` (serveur seulement : vérifiés, listés, avec ville et grille) ; le lien public n'est plus modifiable directement par le chauffeur (`REVOKE UPDATE (slug)`) | appliquée le 17/12/2026, test 0013 vert | pas encore |
| 0014_photos_vehicule | `public_driver` et `public_directory` renvoient `vehicle_photo` (première clé de `vehicles.photo_keys`) ; 6 photos au plus par véhicule (`vehicles_photo_keys_max`) | appliquée le 17/12/2026, test 0014 vert | pas encore |
| 0015_suivi_client | `bookings.tracking_token` (24 caractères, unique, généré par la base) ; `public_tracking(jeton)` et `public_cancel_by_client(jeton)` (annulation jusqu'à 2 h avant, offres retirées, détenteur prévenu, journal) ; « suivi » réservé ; le collègue lit « Le client a annulé » | appliquée le 17/12/2026, test 0015 vert | pas encore |
| 0016_espace_partenaire | `partners.portal_token` (écrit seulement par `partner_portal_set(partenaire, ouvrir)`, journalisé) ; `public_partner_portal(jeton)` et `public_partner_portal_rides(jeton, mois)` : partenaire actif seulement, courses non annulées, aucune donnée client ; « partenaire » réservé | appliquée le 17/12/2026, test 0016 vert | pas encore |
| 0017_absences | `app.unavailabilities` (RLS par chauffeur, 3 mois au plus par absence) ; `public_driver_unavailable(lien, heure)` pour la page publique | appliquée le 18/12/2026, test 0017 vert | pas encore |
| 0018_effacement_client | `client_erase(client)` : nom, téléphone, e-mail, société, notes, passager, messages et notes des courses, nom dans les notifications du chauffeur ; factures et détail des courses gardés ; refus si course en cours ou à venir ; journalisé | appliquée le 18/12/2026, test 0018 vert | pas encore |
| 0019_changement_heure | déclencheur `bookings_reschedule` : l'heure ne change qu'avant le départ (brouillon, devis, confirmée, acceptée), vers une heure future, hors proposition ouverte ; collègue qui roule prévenu ; `booking.rescheduled` journalisé | appliquée le 18/12/2026, test 0019 vert | pas encore |
| 0020_messages_personnalises | `app.message_templates` (chauffeur, langue fr/en, étape, texte de 600 caractères au plus ; RLS par chauffeur) | appliquée le 18/12/2026, test 0020 vert | pas encore |
| 0021_collegues_recents | `recent_colleagues()` : chauffeurs vérifiés avec qui le chauffeur connecté a déjà partagé une course (dans un sens ou l'autre), 6 au plus | appliquée le 18/12/2026, test 0021 vert | pas encore |
| 0022_documents_chauffeur | `app.driver_documents` (7 types de pièces, PDF/JPEG/PNG, date de fin, statut) : dépôt et retrait par le chauffeur (pas d'une pièce validée), lecture par lui et par XCELL ; `admin_review_document` (motif obligatoire pour un refus, notification, journal) | appliquée le 18/12/2026, test 0022 vert | pas encore |
| 0023_rappels_quotidiens | `send_daily_reminders(maintenant)` : « Demain : N courses » au chauffeur qui roule, pièces validées qui expirent (30 jours, 7 jours, expirée) ; `app.reminders_sent` évite les doublons ; serveur seulement | appliquée le 18/12/2026, test 0023 vert | pas encore |
| 0024_avis_verifies | `app.reviews` (une par course, au chauffeur qui a roulé, ni modifiable ni supprimable par lui) ; `public_submit_review` (course terminée, 30 jours) ; `public_tracking` dit si un avis est possible ; `drivers.show_reviews` ; `public_driver_reviews` (tous les avis non masqués) ; `admin_hide_review` (motif, journal) | appliquée le 18/12/2026, test 0024 vert | pas encore |
| 0025_courses_plateformes | `bookings.platform` (enum `ride_platform`) et `platform_ref` (une fois par plateforme et par chauffeur, figés) ; le chauffeur peut créer l'origine `platform` (politique `owner_insert`) ; `close_ride` sans facture de transport du détenteur pour une course de plateforme (sous-traitance gardée si partagée) | appliquée le 18/12/2026, test 0025 vert | pas encore |
| 0026_desistement_fiabilite | `shares.withdrawn_at`, `withdrawn_late`, `withdraw_reason` ; `withdraw_share` (le collègue rend une course acceptée avant l'heure ; tardif à moins de 24 h ; notification au détenteur, journal) ; `driver_reliability` (12 mois : prises, faites, rendues, tardives, retards de plus de 10 min ; chauffeurs vérifiés seulement) | appliquée le 18/12/2026, test 0026 vert | pas encore |
| 0027_prospects | `app.prospects` (RLS : les miens ; suppression libre) ; `prospect_contacted` (premier contact, relance 1, relance 2, puis refus) ; `prospect_list` avec `next_followup_at` (J+5 puis J+14 depuis le premier contact ; rien après un non ou un partenariat) | appliquée le 18/12/2026, test 0027 vert | pas encore |
| 0028_origine_reservation | `bookings.channel` (`page` ou `qr`, non modifiable par le chauffeur ; demandes déjà reçues marquées `page` d'après le journal) ; `public_booking_request` enregistre l'origine | appliquée le 18/12/2026, test 0028 vert | pas encore |
| 0029_missions_assistance | `app.assistance_companies` (XCELL seulement) ; `bookings.assistance_company_id`, `file_number` (un dossier une fois par assisteur), `assistance_paid_on` ; `admin_create_mission` (mission confirmée détenue par le compte chauffeur de l'administrateur) ; `admin_mark_mission_paid` (chauffeur qui a roulé prévenu) ; `admin_list_missions` (échéance = fin de course + délai de paiement) ; `close_ride` : facture adressée à « assisteur · dossier N » | appliquée le 18/12/2026, test 0029 vert | pas encore |
| 0030_retours_testeurs | `app.feedback` (auteur seul, ou XCELL ; insertion des seuls champs auteur, type, page, message) ; administrateurs prévenus ; `admin_handle_feedback` (réponse, auteur prévenu) | appliquée le 20/12/2026, test 0030 vert | pas encore |
| 0031_retours_liste | `admin_list_feedback` (XCELL : retours avec le nom de l'auteur) | appliquée le 20/12/2026, test 0031 vert | pas encore |
| 0032_admin_reservations_web | Vue admin des demandes passager en lecture seule, filtres et pagination, index partiel | non appliquée | non appliquée |
| 0033_demande_passager_unique | Identifiant de tentative et reçu transactionnel, réservés au serveur | non appliquée | non appliquée |

## Connexion (Neon Auth)

- Neon Auth (Managed Better Auth) est activé sur la branche `dev` (`br-broad-water-bgn70qae`). Pas encore sur `main`.
- `neon_auth.user.id` (uuid) = `app.profiles.id` = `app.drivers.id`. La fiche chauffeur est créée par le chauffeur après confirmation de son e-mail ; la RLS impose `status = 'pending'` et `plan = 'essentiel'`.
- Variables : `NEON_AUTH_BASE_URL` (adresse Auth de la branche, console Neon › Settings › Better Auth) et `NEON_AUTH_COOKIE_SECRET` (32 caractères au moins).
- Réglages de `dev` : e-mail et mot de passe ; code de confirmation envoyé à l'inscription et à la connexion d'un compte non confirmé ; e-mail confirmé obligatoire ; connexion automatique après le code ; sessions révoquées après un changement de mot de passe.
- À faire avec l'accord de Mehdi : Neon Auth sur `main`, domaines de confiance (site de test Vercel, production), expéditeur d'e-mails à l'adresse de Relais VTC.
| 0034_admin_dispatch_agenda | Contrôle d’agenda agrégé, limité aux demandes web futures en attente et à l’administration | appliquée sur la base isolée du pilote, 21/12/2026 | non appliquée |
| 0035_admin_dispatch_qualification | Présélection protégée par agenda, véhicule actif, places et pièces chauffeur | appliquée sur la base isolée du pilote, 21/12/2026 | non appliquée |
| 0036_dispatch_pickup_zones | Zones de départ déclarées, comparaison PostGIS en lecture admin | appliquée sur la base isolée du pilote, 21/12/2026 | non appliquée |
| 0037_dispatch_luggage | Capacité bagages déclarée par véhicule et vérification sur un seul véhicule | appliquée sur la base isolée du pilote, 21/12/2026 | non appliquée |
| 0038_dispatch_availability | Créneaux déclarés isolés par chauffeur ; indication de couverture pour l’administration | appliquée sur la base isolée du pilote, 21/12/2026 | non appliquée |
| 0039_admin_targeted_offer | Offre ciblée admin pour réservation web confirmée, réutilise le verrou des partages | appliquée sur la base isolée du pilote, 21/12/2026 | non appliquée |
| 0040_admin_expired_offer | Clôture manuelle de l’offre ciblée expirée et réouverture de la présélection | appliquée sur la base isolée du pilote, 21/12/2026 | non appliquée |
| 0041_admin_dispatch_queue | File de suivi admin des départs confirmés, sans contact ni affectation | appliquée sur la base isolée du pilote, 21/12/2026 | non appliquée |
| 0042_business_accounts | Comptes, organisations et rattachements séparés avec RLS ; administration journalisée | appliquée sur la base isolée du pilote, 21/12/2026 | non appliquée |
| 0058_network_quote_round | Tours d’indications de prix réseau, cibles qualifiées, réponses isolées et comparaison référent/admin, sans attribution | à appliquer sur la base pilote isolée | non appliquée |
| 0059_passenger_quote_choice | Publication explicite du référent et préférence privée du compte passager, aucune affectation/prix/paiement | à appliquer sur la base pilote isolée | non appliquée |
| 0080_ride_live_position | Position du chauffeur pendant la course seulement : une seule par course, lue avec le jeton de suivi (serveur), masquée après 5 minutes, effacée à la fin ou au changement de chauffeur | non appliquée | non appliquée ; **pilote** (`relais-vtc-pilote`, base `relais_pilote`) : appliquée le 24/12/2026, test 0080 vert sur copie |
| 0081_push_subscriptions | Appareils inscrits aux notifications push, file d'envoi sans doublon (serveur), `notifications.pushed_at` | non appliquée | non appliquée ; **pilote** : appliquée le 24/12/2026, test 0081 vert sur copie |
| 0082_push_app_devices | Appareils de l'appli mobile (jeton Expo) dans la même table que les navigateurs, accusés de réception (serveur) | non appliquée | non appliquée ; **pilote** : appliquée le 24/12/2026, test 0082 vert en transaction annulée |
| 0085_share_vehicle_fit | Partage : une course n'est montrée, annoncée et acceptée que si un véhicule actif du chauffeur a assez de places ; envoi à un collègue précis refusé tout de suite s'il n'a pas les places ou l'option. Remplace `my_offers`, `notify_share`, `accept_share`, `shares_guard` ; aucune donnée modifiée | non appliquée | non appliquée ; **pilote** : appliquée le 25/12/2026, test 0085 vert sur base jetable |
| 0086_no_show_fee | Client absent : 75 % du prix prévu, figé sur chaque nouvelle course (`bookings.no_show_bp`), réparti au registre et facturé en mode test ; déclaration impossible avant l'heure du rendez-vous (`P0086`). Courses existantes, plateformes et assistance : rien n'est dû | non appliquée | non appliquée ; **pilote** : appliquée le 25/12/2026, test 0086 vert sur base jetable |
| 0087_no_show_wait | Attente avant « client absent » : 60 min à l'aéroport, 45 min à la gare, 15 min ailleurs (`bookings.no_show_wait_min`), depuis l'heure du rendez-vous ; `no_show_from`, `public_no_show_wait` | non appliquée | non appliquée ; **pilote** : appliquée le 25/12/2026, test 0087 vert sur base jetable |
| 0088_client_delay | Retard annoncé du client (`bookings.client_delay_until`) par son lien de suivi (3 fois au plus) ou par un chauffeur de la course, 6 h au plus ; l'attente avant « client absent » repart de cette arrivée ; chauffeurs prévenus | non appliquée | non appliquée ; **pilote** : appliquée le 25/12/2026, test 0088 vert sur base jetable |
| 0089_waiting_fee | Attente du client : 15 min gratuites, 60 à l'aéroport (`bookings.waiting_free_min`, suit le départ), puis 10 € par tranche de 15 min entamée (`bookings.waiting_slice_cents`, figé à la création) ; le chauffeur qui roule choisit de la facturer ou de l'offrir une fois le client à bord (`waiting_billed_cents`), montant calculé par la base et ajouté au règlement et aux factures | non appliquée | non appliquée ; **pilote** : appliquée le 25/12/2026, test 0089 vert sur base jetable |
| 0090_paid_waiting_preview | Course réglée en ligne avec attente facturée : `admin_commission_preview` compte l'attente et la montre à part (`waiting_cents`), sans rien écrire | non appliquée | non appliquée ; **pilote** : à appliquer après accord de Mehdi, test 0090 vert sur base jetable |
| 0091_driver_territories | Annuaire : département et six villes au plus choisis par le chauffeur (`driver_territories`, chacun sa fiche) ; `public_directory` les renvoie | non appliquée | non appliquée ; **pilote** : à appliquer après accord de Mehdi, test 0091 vert sur base jetable |
