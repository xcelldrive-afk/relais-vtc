# Recherche d'adresse

Un seul service pour tous les champs (réservation, simulateur, chauffeur, administration, partenaires, voix) : `POST /api/adresses`.

## Ce qui est proposé
1. **Nos listes**, sans rien envoyer à l'extérieur (`apps/web/src/lib/addresses/suggest.ts`) :
   - gares et aéroports, dès « gare nan » ou « aérop » ;
   - 8 525 villes de France (`towns.json`, GeoNames, CC BY 4.0), dès trois lettres, la plus grande d'abord ;
   - destinations courantes (« La Baule, centre ») ;
   - plus de 500 000 lieux : hôtels, campings, restaurants, bars, monuments, musées, écoles, hôpitaux, mairies, tribunaux, police, lieux de culte, stades, salles, EHPAD, centres commerciaux (`places.ts`, voir plus bas).
2. **La recherche publique de l'IGN** : numéros, rues, lieux. Un résultat qui ne contient pas les mots cherchés est écarté, l'outre-mer aussi.
3. **Une faute** (« guerrande », « carkefou », « belami ») : le nom proche est proposé.

## Règles
- `near` : l'autre lieu du trajet, arrondi à une centaine de mètres. Il classe seulement (« la gare », une rue sans ville). Ce n'est jamais la position de la personne ; celle-ci (`origin`) demande toujours son accord et affiche les distances.
- « Gare » ou « aéroport » sans autre repère : Nantes. Le nom complet est toujours affiché.
- Rien ne correspond : les lieux proches sont montrés avec « Lieu exact non trouvé » (`approx`).
- IGN en panne : nos listes répondent encore ; pour une rue, la panne est dite.

## Limites
- Lieux : ce que les contributeurs d'OpenStreetMap ont saisi. Un établissement récent ou fermé peut manquer ou rester. Petits commerces absents. Google Places irait plus loin (`RELAIS_GOOGLE_PLACES_ENABLED`, clé et facturation à régler par Mehdi).
- Une ville choisie sans rue donne le centre : le chauffeur demande l'adresse exacte.

## La liste des lieux connus
- Fichier : `apps/web/src/lib/addresses/lieux.txt.br`, lu en mémoire au premier appel (environ un quart de seconde), puis une recherche prend quelques centièmes de seconde. Ni base de données, ni service extérieur.
- Source : OpenStreetMap (extrait Geofabrik), licence ODbL : mention obligatoire dans les Mentions légales, et la liste reste publique dans ce dépôt. Communes : contours Etalab.
- **Mise à jour**, deux ou trois fois par an : pousser une branche `donnees/…` qui touche `ops/lieux/`. Le travail GitHub « Lieux connus » fabrique le fichier et l'ajoute à la branche. Recopier ensuite ce seul fichier dans une branche `feature/…` : l'historique ne garde ainsi qu'une version.
- Classement : tous les mots doivent y être ; puis le nom exact, le genre demandé (« hôtel », « camping »), la ville dite, la notoriété (page Wikipédia ou Wikidata) et la distance à l'autre lieu du trajet.
- Aucun cabinet médical ni nom de praticien n'est gardé.
