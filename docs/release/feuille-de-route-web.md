# Relais VTC · cahier de développement et recette

Cette feuille de route croise le cahier des charges « Plateforme VTC nationale hybride » du projet, les exigences complémentaires de CLAUDE.md et les lots décrits dans le README. Les choix historiques d'infrastructure ne justifient pas de réécrire le projet : conserver la stack actuelle (Next.js, Neon) et isoler de nouveaux services seulement si nécessaire. « En code » ne signifie pas « validé en conditions d'usage ». Web d'abord (passager, chauffeur, administration). Les apps natives suivront un web pilote validé.

| Lot | En code sur le pilote | À développer ou à vérifier avant ouverture |
| --- | --- | --- |
| Réservation passager | Annuaire, pages locales, demande au chauffeur, devis et suivi ; protections anti-doublon | Vérifier parcours mobile et course complète Nantes avec repli sans clé ; offres comparables entre prestataires, compte passager (historique, factures et assistance) et réservations récurrentes à développer. Une nouvelle demande ne vaut jamais confirmation. |
| Métier chauffeur et flotte | Fiche métier, tarifs, agenda, absences, clients, rappel, GPS, suivi et documents ; saisie des courses plateformes | Recette de clôture et exports ; organiser rôles de flotte, affectation interne, événements d'exploitation et configuration multi-véhicule. Pas de lecture inter-flottes. |
| Partage et marketplace | Offre ciblée ou réseau, acceptation, désistement, commission et traçabilité en test | Vérifier prise exclusive lors de deux acceptations simultanées ; ajouter demande de prix et concurrence entre offres avec expiration transparente ; tester dans une base isolée. |
| Dispatch central et immédiat | Simulation admin : disponibilité, vérification et justificatifs, zone, catégorie, capacité, délais d'approche ; créneaux fictifs et alerte sur l'agenda du chauffeur avant acceptation ; aucune affectation | Contrôle d’agenda d’une vraie demande web depuis les réservations admin (migration 0034, en lecture seule). Présélection par catégorie, places et pièces chauffeur (migration 0035). Zone de départ déclarée (migration 0036), capacité bagages par véhicule (0037) ; créneaux déclarés couvrant le trajet et le battement (0038) ; ajouter les pièces par véhicule, sans révéler le détail de l’agenda ; calculer ETA routier à partir de positions consenties et limitées à la course. Définir l'usage des performances opérationnelles et les règles de départage. Offre ciblée et minutée sur réservation web confirmée (0039), acceptation unique ; reprise manuelle après expiration (0040) ; file de suivi et traitement manuel lorsqu’aucun chauffeur n’est prêt (0041). |
| Comptes entreprises | Prospects, partenaires, commissions et projets d'assistance | Séparer organisations et membres ; personnes autorisées, réservation pour tiers, approbation, centres de coûts, contrats tarifaires, facturation consolidée et rapports. Vérifier l'étanchéité des organisations avant l'accès pilote. |
| Parcours assistance et plateformes | Missions, dossiers uniques, facture et suivi ; import assisté de demandes | Développer affectation urgente et contrôle des dépassements ; API transporteurs uniquement via accords et identifiants officiels ; en cas de panne, permettre saisie et correction sans doublon. |
| Où est mon chauffeur ? | Historique des statuts, suivi passager, accès GPS chauffeur | Vérifier le suivi existant sur mobile ; ETA et position ne sont pas encore des données temps réel. Justifier chaque collecte, limiter durée et audience, permettre retour au suivi par statuts. |
| Paiements, revenu, facturation | Documents et registre en mode test | Tester Stripe Connect en environnement de test : paiement, webhooks idempotents, remboursement, répartition, rapprochement. Pas de paiement réel avant validation métier et juridique. Pas de tarif ou de commission production changé sans accord. |
| Intégrations et voix | Google Routes, recherche IGN, extraction Anthropic et transcription Mistral prévues dans le web, repli manuel | Tester avec clés et quotas isolés. Parcours passager vocal : dictée, vérification des champs critiques, récapitulatif explicite, puis confirmation manuelle. Suivi de vol et Google Agenda OAuth séparés. |
| Design, référencement et marketing | Espaces web responsifs, annuaire et premiers contrôles SEO ; preview noindex | Recette accessibilité et parcours sur téléphone ; prévoir gestion éditoriale des pages villes, gares, aéroports et itinéraires et les tester sur le domaine approuvé, sans fausses zones ni prix ; mesurer réservations confirmées, pas seulement les clics. Animations respectant la préférence de mouvement réduit. |
| Administration et fiabilité | Demandes, chauffeurs, retours, assistance, avis | Ajouter zones, couverture, litiges, gestion des commissions et remboursements, file d'incidents et audit des actions privilégiées ; tester erreurs fournisseur, accès non-admin, séparation des données et restauration. |
| iOS et Android | Pas de lancement natif dans ce périmètre pilote | Adapter les parcours stabilisés et vérifier notifications, permissions et usage terrain avant soumission aux stores. |

## Ordre de livraison proposé

1. **Pilote conducteur de bout en bout** : Preview isolée, compte de test, réservation fictive, prise en charge, suivi passager, clôture, contrôle admin et retour testeur.
2. **Dispatch assisté et marketplace** : périodes de disponibilité, liste recommandée et décision humaine ; ensuite disponibilité réelle, coût et exclusivité ; offres de prix comparables en réservation planifiée.
3. **Comptes entreprise et gestion flotte** ; parallèlement, sandbox paiement et intégrations autorisées.
4. **Ouverture web**, zone par zone après recette, puis adaptation iOS/Android.

### Contrôle de la simulation

Dans la Preview, ouvrir **Administration → Simuler le dispatch** avec un compte administrateur de test. Vérifier : deux chauffeurs classés pour la gare, seul Van B pour six passagers, aucun chauffeur pour le van demandé en six minutes. Vérifier qu'un compte chauffeur ordinaire ne peut pas ouvrir l'écran. Ne saisir, transmettre ou réclamer aucune position réelle pendant cette recette.

**Agenda chargé :** la Berline A est plus rapide mais encore occupée à l'approche ; la Berline E est absente pendant le trajet ; seul le Van B reste recommandé. Dans « Courses proposées », tester ensuite un chauffeur fictif ayant une course ou une absence sur le créneau : un avertissement doit s'afficher sans divulguer le détail d'une autre course. À ce stade, le trajet proposé réserve 45 min par défaut et 15 min de battement ; ce n'est pas une garantie de disponibilité ni un verrou d'affectation.


### Contrôle d’agenda à partir d’une demande web
Après application de la migration 0034 **sur la base pilote seulement**, créer une demande fictive future, puis ouvrir **Administration → Réservations web → À traiter → Présélectionner les chauffeurs**. Les chauffeurs vérifiés sont comparés sur la durée du trajet (45 min en l’absence de durée connue) plus 15 min de battement. Vérifier les trois résultats avec données fictives : aucun conflit, absence, course existante. Le contrôle ne tient pas compte de l’approche et ne confirme jamais une disponibilité. Vérifier le refus hors administration ; aucun contact client, détail de course ni motif d’absence ne doit apparaître.


### Présélection des chauffeurs
Après migration 0035, le même écran classe en tête les chauffeurs sans conflit ayant un véhicule actif (catégorie exacte et places) et les quatre justificatifs chauffeur vérifiés : carte VTC, permis, inscription au registre, assurance RC pro. Les dates exigées par le contrôle pilote pour la carte VTC et l’assurance doivent couvrir la fin du trajet en heure de Paris ; pour le permis et le registre, une pièce validée sans échéance reste admissible. Le contrôle ne divulgue ni dates ni fichiers. La destination, l’approche, les bagages, les pièces du véhicule et la confirmation de disponibilité restent manuels.


### Zones déclarées de départ
Dans **Mon profil → Mes zones de prise en charge**, cocher Nantes, Brest et/ou Tours. Chaque choix signifie 20 km à vol d’oiseau autour d’un centre de référence, valeur pilote et non périmètre réglementaire. Les repères Nantes et Brest sont repris des fixtures géographiques du dépôt ; le repère Tours est celui du projet [OpenStreetMap Touraine](https://wiki.openstreetmap.org/wiki/FR:Tours). Une demande géocodée proche de Nantes est couverte par un chauffeur qui a coché Nantes, hors zone pour Brest seul ; sans choix ou sans géocodage, la zone reste inconnue. La couverture ne concerne pas la destination, n’exige aucune position du chauffeur et n’engage à aucune course.


### Capacité bagages par véhicule
Dans **Mon profil → Mes véhicules → Modifier la fiche**, déclarer entre 0 et 12 valises standard pour chaque véhicule actif avec toutes ses places utilisées. Un champ vide signifie non renseigné. La présélection vérifie la catégorie, les places et les bagages sur **un seul véhicule**, et ne présume rien pour les bagages hors gabarit. Un trajet sans bagage n’exclut pas un véhicule qui n’a pas renseigné sa capacité.


### Créneaux déclarés
Dans **Mon agenda → Mes créneaux disponibles**, déclarer un créneau en heure de Paris (24 h maximum, dans les 31 prochains jours). Pour une demande à 10 h, trajet prévu 45 min, un créneau 10 h–11 h couvre le trajet et le battement de 15 min ; 10 h–10 h 45 donne une couverture partielle. Des créneaux adjacents peuvent être saisis comme une seule fenêtre pour couvrir un trajet complet. Une absence ou une course existante reste bloquante même si le chauffeur a déclaré un créneau. Rien n’est réservé ou envoyé automatiquement ; les heures déclarées ne sont pas détaillées dans la présélection.


### Offre interne ciblée
Dans le pilote seulement : **Réservations web → Confirmées → Proposer à un chauffeur**. Vérifier la cible, la rémunération et les conditions du trajet dans le panneau de confirmation. Une offre interne va à un seul chauffeur, dans « Courses proposées », sans e-mail ni paiement. Elle expire après 30 min au plus, au minimum une heure avant le départ. Un devis non confirmé interdit l’envoi ; une seconde offre ouverte est refusée. Le chauffeur reste libre d’accepter. Après expiration, **Clôturer l’offre expirée** rouvre la présélection sans envoyer automatiquement une offre à un autre chauffeur. Une offre déjà acceptée n’est jamais clôturée par cette action.


### File de suivi
Dans **Administration → Suivre le dispatch**, afficher les départs confirmés des sept prochains jours, les offres ouvertes et celles à clôturer ou à reproposer. Les courses présentes sont sans affectation ou déjà suivies par le dispatch du pilote avant acceptation ; une course uniquement affectée à son détenteur n’est pas signalée. Un départ dans l’heure est à traiter manuellement. La page détaillée indique quand aucun chauffeur ne peut recevoir d’offre selon les critères du pilote. Aucun changement de statut, e-mail ou paiement n’est automatique.


### Comptes entreprises en pilote
Un utilisateur connecté avec e-mail vérifié ouvre **Espace entreprise** (depuis l’écran de bienvenue, sans fiche chauffeur, ou depuis son profil) et génère sa référence. Cette référence ne donne aucun droit à elle seule. Dans **Administration → Comptes entreprises**, un administrateur crée l’entreprise avec un premier référent puis utilise la référence du compte approuvé pour ajouter ou retirer un accès. Un membre ne voit que ses entreprises et son propre rôle. Aucun envoi, réservation ou paiement n’est déclenché. Les droits de réservation, les centres de coûts et la facturation viennent ensuite.

### Centres de coûts du pilote
Après migration 0043, depuis **Espace entreprise → Centres de coûts**, un référent peut créer puis archiver un code interne. Les réservants peuvent consulter la liste, jamais la modifier. Avec deux entreprises fictives, créer le même code des deux côtés et vérifier qu’aucun membre ne peut ouvrir ou modifier la liste de l’autre entreprise. L’archivage conserve le code pour éviter sa réutilisation. Le rattachement aux brouillons de réservation et la facturation ne font pas partie de cette étape.

### Brouillons de déplacement entreprise
Après migration 0044, **Espace entreprise → Brouillons de réservation** permet de préparer ou modifier un trajet avec un départ futur (heure de Paris), deux adresses, 1 à 8 passagers et un centre de coûts actif. Le réservant n’accède qu’à ses propres brouillons ; les référents voient les brouillons de leur société. Un centre archivé reste visible sur l’ancien brouillon, mais un centre actif est requis pour enregistrer toute modification. Aucune réservation, notification, affectation, tarification ou facturation ne découle de cet écran.

### Validation interne des déplacements
Après migration 0045, un réservant peut soumettre son brouillon au référent. Celui-ci valide en interne ou demande une correction avec un motif visible dans l'espace entreprise. Une demande soumise ou validée est verrouillée ; une demande renvoyée peut être corrigée et resoumise. Une décision sur une ancienne version est refusée. Le départ doit rester futur et le centre de coûts actif à la soumission et à la validation. À tester sur des comptes fictifs (réservant, référent de la même société, référent d'une autre société). « Validé en interne » ne vaut ni réservation ni confirmation de chauffeur ; aucun envoi ni paiement.

### File administrative des demandes entreprises
Après migration 0046, un référent peut transmettre explicitement une demande validée à Relais VTC si son départ est futur et son centre actif. Une validation seule ne la transmet pas. La demande apparaît une seule fois dans **Administration → Demandes entreprises**. L’administration peut la marquer comme vue, avec retour visible dans l'espace entreprise. Vérifier également qu'aucune demande non transmise n'apparaît dans cette file. Cette étape ne produit ni devis, ni réservation, ni notification externe, ni affectation de chauffeur.

### Brouillons de devis entreprises
Après migration 0047, dans **Administration → Demandes entreprises**, préparer un brouillon pour un trajet transmis dont le départ est futur. Saisir un total TTC en euros et une échéance en heure de Paris, avant le départ. Une version modifiée dans un autre onglet ne peut pas être écrasée. Enregistrer ne marque pas la demande comme vue et ne montre aucun prix à l’entreprise. Il n’y a ni envoi, ni conversion en réservation, ni affectation, ni paiement.

### Présentation d’un devis au référent
Après migration 0048, dans **Administration → Demandes entreprises**, confirmer explicitement le total TTC et l’échéance du brouillon avant de le rendre visible. Seuls les référents de cette entreprise le voient dans leurs brouillons. Le devis est figé après présentation et reste consultable après expiration. Aucun courriel, réservation, paiement ni affectation. Tester avec deux entreprises fictives et un compte réservant sans accès au devis.

### Réponse au devis entreprise
Après migration 0049, un référent peut demander à Relais VTC de poursuivre ou décliner un devis publié, tant qu’il est valide et que le centre est actif. La réponse est unique et apparaît dans la file administrative. Elle ne confirme aucune réservation et ne déclenche ni courriel, ni paiement, ni affectation.

### Vues de suivi des devis
Dans **Administration → Demandes entreprises**, les demandes à chiffrer ou pour lesquelles le référent demande de poursuivre apparaissent dans **À traiter** ; les devis valides sans réponse dans **En attente** ; les départs passés, refus et devis expirés sans réponse dans **Historique**. Une demande de poursuite à départ futur reste visible même si le devis expire ensuite. Les compteurs et filtres couvrent le lot de 50 demandes chargé par le pilote. Ces vues ne modifient aucun statut et n’envoient rien.

### Interface de la file des devis
Les compteurs sont intégrés aux filtres et chaque carte donne la priorité au trajet, à l’état et au montant TTC (s’il existe). Vérifier sur téléphone puis sur ordinateur avec un devis expiré pour lequel le référent demande de poursuivre. Le statut et l’avertissement restent textuels. L’animation courte d’apparition est désactivée lorsque la réduction des animations est activée dans le système.

### Accord sur un prix réseau différent (lot 63)
Après migration 0062 sur **le pilote uniquement**, un passager rattaché à une demande web confirmée mais non attribuée peut accepter un nouveau montant TTC exact, différent du prix historique. Le formulaire présente les deux prix et l'écart, avec un consentement distinct. Un dossier avec pièce émise, devis accepté, écriture financière, partenaire ou mission tierce n'est pas admissible. L'accord est unique et historisé ; le référent et l'administration peuvent le lire, mais aucun changement de prix, nouveau dossier, partage ni paiement n'est déclenché. Un tour expiré ne permet pas de contourner cet accord par un partage ordinaire. Le remplacement atomique et l'offre ciblée au nouveau prix restent à implémenter dans le lot suivant. Tester montant falsifié, mauvais compte, document existant, double clic et expiration, puis vérifier que le prix initial reste figé.

La commande de migration exceptionnelle 0050–0061 a été retirée de la configuration Vercel après son exécution autorisée. Aucune migration 0062 n'est déclenchée par le build.

### Remplacement du dossier réseau au nouveau prix (lot 64)
Après migration 0063 du pilote uniquement, l’administration recontrôle le chauffeur et confirme le remplacement, exclusivement après accord exact du passager sur les deux montants. La transaction conserve le dossier initial et sa version de prix, clôt l’ancien dossier et ses liens de devis non acceptés, puis crée une référence et un jeton distincts au nouveau prix. Les informations de trajet, passagers/coordonnées, options, compte, référent et commission sont conservées. Une empreinte privée de ces conditions est enregistrée lors de l’accord ; un changement invalide la conversion. Un accord sans empreinte antérieur à 0063 doit être renouvelé. Une seule offre ciblée est créée, avec échéance du tour initial ; l’acceptation effective reste celle du chauffeur. Aucun paiement, transfert externe ou document automatique. En cas d'échec de requalification, d'expiration ou de dossier engagé, rien ne doit être remplacé. Après expiration d'une offre créée, il faut un nouveau tour et un nouvel accord, même si le prix reste identique. Le passager voit un seul dossier à venir, l’ancien est marqué remplacé dans l’historique ; le lien public initial reste clos, et ne donne jamais le jeton du nouveau dossier.

### Connexion sans mot de passe et diagnostic Auth (lot 65)
La route pilote /connexion/email est disponible depuis l'inscription et la connexion, côté chauffeur et passager. Code e-mail de connexion (type sign-in, six chiffres), géré par Neon Auth ; option lien magique sous drapeau RELAIS_PILOT_MAGIC_LINK=1, à activer uniquement après validation du plugin et du fournisseur e-mail sur le projet Auth isolé. Le code est distinct de la vérification d'adresse d'inscription. La redirection est construite côté serveur, sans URL fournie par le formulaire ; limites de demandes et tentatives en mémoire, complétées par les limites du fournisseur. Aucun droit chauffeur/admin n'est accordé par le lien seul. Proxy brut d'envoi bloqué ; vérification du lien permise seulement si le drapeau est actif. Les journaux d'inscription/connexion ne montrent que les catégories connues et la phase, pas les mots de passe, e-mails, tokens ou réponses brutes. Tester localement avec données fictives puis recette authentifiée isolée, sans modifier la production.

#### Flottes : socle des équipes (lot 77)
Création d'une équipe privée par chauffeur vérifié, référence privée, invitation nominative 24 h, acceptation ou refus, retrait et historique. Aucun partage implicite de données ou de ressources ; prochaines étapes : délégations granulaires et accès véhicule explicitement consentis, puis affectation interne avec vérification d'agenda.

#### Flottes : gestionnaire délégué (lot 78)
Délégation limitée à ses propres invitations : proposition nominative par responsable, acceptation distincte, retrait par les deux parties, aucun transfert des pouvoirs d'administration. Les invitations non acceptées sont retirées avec la délégation ou la sortie de l'équipe. Prochain lot : lien véhicule par consentement individuel, projection minimale, révocation.

#### Flottes : répertoire véhicule consenti (lot 79)
Visibilité minimale choisie individuellement par véhicule/équipe, version et appartenance vérifiées, retrait immédiat, aucune autorisation d'utilisation. Prochaine étape : préparer une affectation interne avec une autorisation d'usage distincte, vérification de planning et consentement de l'exécutant ; ne pas assimiler visibilité à disponibilité.

#### Flottes : préparation nominative des créneaux (lot 80)
Propositions privées du titulaire, acceptation distincte du destinataire, conflits de créneaux interéquipes et contrôle ponctuel d'agenda, retrait automatique à la perte de portée. Pas de réservation réelle ni autorisation d'usage. Prochaine étape : réévaluer les accords de créneaux au fil des modifications d'agenda pour un tableau de suivi opérationnel et préparer les contrôles d'affectation, sans garantir l'usage ou changer le dispatch.

#### Flottes : suivi personnel transversal (lot 81)
Vue de toutes ses propres propositions, compteurs, filtres et historique paginé, contrôle de l'agenda à la lecture réservé au destinataire. Préparer ensuite la synthèse opérationnelle de l'équipe pour le responsable (membres, invitations, parc consenti) sans divulguer les créneaux ou diagnostics privés d'autres parties.

### Répéter un déplacement entreprise depuis l'historique
Dans **Espace entreprise → Déplacements → À reprendre / historique**, une course terminée visible par le membre propose « Reprendre ce trajet » et « Préparer le retour ». Le nouveau brouillon affiche les deux adresses (inversées pour le retour), le nombre de passagers et l'ancien centre de coûts s'il est toujours actif. Le membre choisit un nouveau départ (heure de Paris), vérifie ses champs puis enregistre explicitement un nouveau brouillon. Une nouvelle validation interne et un nouveau devis sont nécessaires. Aucun ancien voyageur, téléphone, prix, numéro de course, jeton de suivi, chauffeur ou état d'approbation n'est réutilisé. Un centre archivé doit être remplacé. L'accès repose sur la liste des 500 déplacements chargés et autorisés par les règles de la base, et un identifiant extérieur ou une course non terminée ne préremplit rien. Aucun changement de schéma, aucun envoi, aucun paiement ni nouvelle réservation sur simple navigation.

### File entreprises complète et paginée
Après migration additive 0127, **Administration → Demandes entreprises** cherche toutes les demandes transmises par société, centre de coûts, adresse de trajet ou référence de réservation (recherche textuelle littérale, sans nom du voyageur ni téléphone). Les compteurs de chaque vue correspondent à l'ensemble des demandes trouvées ; la pagination affiche 50 demandes, action d'abord, puis attente et historique. La recherche et les changements de vue ne modifient aucune donnée. La page conserve les actions existantes de devis, de lecture et de création explicite de course. Si la fonction SQL n'existe pas encore, la liste historique de 50 est clairement signalée, sans fausse recherche globale ; une autre panne affiche une erreur. La recette PostgreSQL jetable vérifie 57 demandes fictives, une demande non transmise, les droits administratifs, les compteurs, les deuxième/dernière pages, les recherches et les vues. Vérifier la migration séparément sur le pilote avant de déclarer la fonctionnalité active.


### Relevé mensuel entreprise par centre et synthèse comptable
Dans **Espace entreprise → Relevé**, réservé au référent vérifié de la société, choisir un mois puis « Tous les centres » ou un seul centre ayant des courses dans ce mois (y compris les anciens centres archivés). Les montants TTC, le détail et les quatre téléchargements utilisent exactement le même périmètre. La synthèse PDF/CSV contient les codes/libellés des centres, le nombre de courses et les montants agrégés, sans nom, adresse, référence de course/facture ni jeton de suivi de voyageur. Le relevé détaillé reste disponible pour les personnes habilitées. Le changement de mois réinitialise le filtre. Un centre inconnu ou multiple n'élargit jamais un téléchargement à la société entière. Si 2 000 lignes sont retournées par la fonction SQL historique 0097, le relevé peut être tronqué : les totaux et exports sont bloqués avec un message explicite, y compris si un centre est demandé. Un mois complet au-delà de cette limite nécessite un futur agrégat SQL et export paginé; aucun nouveau schéma ni droit ajouté à ce lot. Recette avec deux centres fictifs, synthèses et détail, refus non-référent et paramètres ambigus, plafond de lecture, aucun paiement ni envoi.
