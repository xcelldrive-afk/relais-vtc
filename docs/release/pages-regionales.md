# Site national et pages régionales (demande de Mehdi du 27/12/2026)

## Ce qui change
- `/` : accueil national. Une phrase, une recherche (région, aéroport, gare, événement), le film, la carte des 13 régions, les grands aéroports et gares, les prochains événements, le déroulé d'une course, les questions.
- `/chauffeurs/region/<région>` : une page par région métropolitaine. Repère propre à la région, carte, aéroports à vols réguliers, gares, événements, chauffeurs réservables, questions, régions voisines.
- `/chauffeurs/departement/<département>` : 96 pages, une par département métropolitain, chauffeurs ou non. Repère pour arriver, carte, gares principales, aéroports les plus proches de la préfecture, lieux connus, villes les plus peuplées, événements du département, questions, départements limitrophes. Données : `tools/departements/`.
- `/chauffeurs/nantes` : même style épuré, lien vers les Pays de la Loire.
- Barre client translucide, pleine si la personne demande moins de transparence ou plus de contraste.

## Règles
- Le nombre de chauffeurs vient de l'annuaire réel. À zéro, la page le dit et ne propose ni réservation ni prix.
- Une date d'événement n'apparaît que si elle est publiée (relevé du 27/12/2026). Passée, elle laisse la place au mois habituel. À revoir chaque année dans `src/lib/region-content.ts`.
- Les distances sont calculées à vol d'oiseau et annoncées comme telles. Aucune durée ni aucun prix inventé.
- Les pages des régions et des départements sont ouvertes aux moteurs depuis le 28/12/2026, à la demande de Mehdi (`APPROVED` dans `src/lib/local-content.ts`). Pour en retirer : remplacer `/chauffeurs/region` ou `/chauffeurs/departement` par la liste des pages à garder.

## Données structurées
`BreadcrumbList`, `CollectionPage`, `ItemList` (aéroports avec code IATA, gares, coordonnées), `FAQPage`, et `Event` seulement pour les dates publiées à venir. Aucun `LocalBusiness` pour une région sans chauffeur.

## Sources
Contours : Admin Express, IGN, licence ouverte Etalab 2.0. Gares : Trainline Stations, ODbL. Aéroports : OurAirports, domaine public. Crédits dans les mentions légales.

## Limites
- Des pages sans chauffeur peuvent être peu ou pas retenues par Google : le classement viendra surtout des chauffeurs réels, des avis et des liens.
- Corse et métropole seulement : pas de page outre-mer.
- La carte écarte les repères qui se recouvrent : elle situe, elle ne mesure pas.
- L'accueil est régénéré toutes les dix minutes : un nouveau chauffeur peut y apparaître avec ce délai.
