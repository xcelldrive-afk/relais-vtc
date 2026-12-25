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
