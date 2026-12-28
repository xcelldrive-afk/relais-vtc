# Recherche d'adresse

Un seul service pour tous les champs (réservation, simulateur, chauffeur, administration, partenaires, voix) : `POST /api/adresses`.

## Ce qui est proposé
1. **Nos listes**, sans rien envoyer à l'extérieur (`apps/web/src/lib/addresses/suggest.ts`) :
   - gares et aéroports, dès « gare nan » ou « aérop » ;
   - 8 525 villes de France (`towns.json`, GeoNames, CC BY 4.0), dès trois lettres, la plus grande d'abord ;
   - destinations courantes (« La Baule, centre »).
2. **La recherche publique de l'IGN** : numéros, rues, lieux. Un résultat qui ne contient pas les mots cherchés est écarté, l'outre-mer aussi.
3. **Une faute** (« guerrande », « carkefou », « belami ») : le nom proche est proposé.

## Règles
- `near` : l'autre lieu du trajet, arrondi à une centaine de mètres. Il classe seulement (« la gare », une rue sans ville). Ce n'est jamais la position de la personne ; celle-ci (`origin`) demande toujours son accord et affiche les distances.
- « Gare » ou « aéroport » sans autre repère : Nantes. Le nom complet est toujours affiché.
- Rien ne correspond : les lieux proches sont montrés avec « Lieu exact non trouvé » (`approx`).
- IGN en panne : nos listes répondent encore ; pour une rue, la panne est dite.

## Limites
- Hôtels et commerces absents de la base publique : la rue est demandée. Google Places les trouverait (`RELAIS_GOOGLE_PLACES_ENABLED`, clé et facturation à régler par Mehdi).
- Une ville choisie sans rue donne le centre : le chauffeur demande l'adresse exacte.
