# Annuaire par département et par ville (demande de Mehdi du 25/12/2026)

Relais VTC est un site distinct des autres sites de XCELL. Il sert d'annuaire : le client trouve un chauffeur et réserve directement auprès de lui, sur le web ou dans l'appli.

## Pages
| Adresse | Rôle |
|---|---|
| `/chauffeurs` | Annuaire : recherche par ville, département (nom ou numéro), véhicule et passagers |
| `/chauffeurs/departement/loire-atlantique` | Chauffeurs et villes du département |
| `/chauffeurs/nantes` | Chauffeurs de la ville, prix gare-aéroport |
| `/chauffeurs/nantes/gare-de-nantes` | Gares et aéroports |
| `/nom-du-chauffeur` | Réservation directe |
| `/reserver` | Un trajet, le prix de chaque chauffeur, puis la demande |

- 96 départements et 164 villes sont prêts dans `packages/shared/src/territories.ts`. Une page n'apparaît que si un chauffeur vérifié y prend des clients.
- Paris est une ville et un département : une seule page.
- Le chauffeur choisit son département et six villes au plus dans **Mon profil → Mes villes dans l'annuaire** (migration 0091). Il apparaît après les chauffeurs installés dans la ville.

## Fiche du chauffeur (0106)
- **Mon profil → Ma fiche publique** : langues, services, moyens de paiement, confort à bord. Liste fermée, sans texte libre : rien à relire, ni téléphone ni promesse.
- Affiché sur sa page (« Bon à savoir », « Informations données par… ») et dans les listes (« Parle anglais »). Rien n'est affiché tant que le chauffeur n'a rien coché.
- L'annuaire se filtre par langue, parmi celles réellement parlées par un chauffeur listé.
- Données structurées : `knowsLanguage`, `paymentAccepted`, fil d'Ariane vers la ville.

## Présentation du chauffeur (0107)
- Même écran : 40 à 500 caractères, avec ses mots. Téléphone, e-mail et adresse de site sont refusés.
- **Rien n'est publié sans relecture** : l'administrateur est prévenu, publie ou renvoie avec un motif (**Administration → Présentations à relire**). Le texte précédent reste en ligne pendant la relecture. Un texte en ligne peut être retiré.
- Si le chauffeur change son texte pendant la relecture, la décision est refusée : on ne publie que ce qu'on a lu.
- À renvoyer : prix, avis, promesse invérifiable, donnée de santé.

## Être réservable (0108)
- **Mon profil → Recevoir des réservations**, et l'accueil tant qu'il reste une étape : ce qui est fait, ce qui manque, pourquoi.
- Le nécessaire : fiche validée, tarifs, véhicule et immatriculation, annuaire, alertes sur le téléphone. Pour être choisi : facturation, photo, langues et services, présentation, agenda.
- La photo ne compte pas tant que le stockage de fichiers est coupé.
- **Administration → Chauffeurs** : avancement de chacun et rappel prêt (WhatsApp, SMS, e-mail) que l'administrateur relit et envoie lui-même. L'agenda relié n'y figure pas.

## Prix vers les destinations courantes
- Page d'une ville : tableau au départ de la gare (Nantes : Clisson, Pornic, Saint-Nazaire, Puy du Fou, La Roche-sur-Yon, La Baule, Angers, Rennes). Liste dans `packages/shared/src/hubs.ts`.
- Du moins cher au plus cher, avec la grille réelle de chaque chauffeur de la page. Un itinéraire seulement estimé n'est pas montré. Itinéraires relus une fois par semaine.
- Une ligne ouvre `/reserver` avec le trajet rempli.
- **Pas de page par trajet** : « VTC Nantes Angers », « Rennes » ou « Puy du Fou » n'ont pas de volume de recherche mesurable (Ubersuggest, 26/12/2026), alors que « vtc nantes » est à 1 600 par mois. Des pages presque identiques feraient baisser le site.

## Ce que Google verra
Seules les pages relues par Mehdi peuvent être indexées (`APPROVED` dans `lib/local-content.ts`) : Nantes et la Loire-Atlantique pour commencer. Les autres fonctionnent, sans être proposées aux moteurs. Des centaines de pages presque identiques feraient baisser tout le site.

Pour ouvrir une ville : au moins un vrai chauffeur, un texte propre à la ville (gare, aéroport, lieux), relecture par Mehdi, puis ajout à la liste.

## Réservation
- `/reserver` est ouvert à tous hors pilote, sans compte.
- Les prix comparés viennent de la grille de chaque chauffeur, sur un seul itinéraire. Un chauffeur absent ou sans assez de places est « Indisponible ». Le prix est revérifié avant l'envoi.

## Appli mobile
Une seule appli : au premier lancement, « Réserver une course » ou « Je suis chauffeur ». Voir `apps/driver/README.md`. Reste à faire : projet Expo, clés Firebase et Apple, essai sur de vrais téléphones, fiches des stores.

## Limites
- La Corse est couverte, pas l'outre-mer (le calcul d'itinéraire se limite à la métropole).
- La comparaison porte sur douze chauffeurs à la fois.

## Véhicule des courses (0109)

- **Mon profil → Mes véhicules** : un seul véhicule des courses à la fois, celui que voient les clients et le dispatch. Les autres sont en réserve, visibles par le chauffeur seul.
- Le premier véhicule ajouté est proposé d'office comme véhicule des courses. Pour les suivants, bouton « Utiliser pour mes courses ».
- Refusé pendant une course en cours. Si des courses à venir ont plus de passagers que de places, le changement passe et le nombre de courses concernées est annoncé.
- **Modifier la fiche** (0110) : marque, modèle, immatriculation, catégorie, places et valises au même endroit. Changer la marque, le modèle ou la plaque demande un nouveau contrôle des pièces et retire le véhicule de la flotte ; refusé pendant une course.
- Aucune pièce n'est exigée pour choisir (comme avec le formulaire de facturation). L'administrateur est prévenu, « Véhicule à contrôler », dès que le véhicule vu par les clients change, quel que soit l'écran (déclencheur 0110). Choix et changements s'écrivent au journal.
- « Ma facturation » ne demande plus le véhicule et « Capacité bagages » renvoie vers « Mes véhicules », où se trouvent aussi les photos quand leur envoi est ouvert.
