# Contenu et réservations : Grand Ouest d'abord (demande de Mehdi du 28/12/2026)

## Règle de publication
Une page est proposée aux moteurs seulement si les quatre conditions sont vraies :
1. un chauffeur vérifié et réservable couvre la ville (ou la ville de départ du trajet) ; les guides généraux n'en ont pas besoin ;
2. son contenu lui est propre : aucun texte repris d'une autre page (`src/lib/grand-ouest.test.ts` le contrôle) ;
3. chaque renseignement local a une source officielle et une date de relecture, visibles sur la page ;
4. les prix viennent des grilles réelles des chauffeurs ; sinon aucun prix.
Tant qu'une condition manque, la page reste ouverte aux visiteurs, en `noindex, follow`, hors du plan du site.

## Ce qui existe
- Villes préparées (`src/lib/city-guides.ts`) : Saint-Nazaire, La Baule, Angers, La Roche-sur-Yon, Les Sables-d'Olonne, Rennes, Tours, La Rochelle, Brest. Nantes a ses propres repères.
- Cinq trajets (`src/lib/trips.ts`, `/trajets/…`) : pas une page par couple de villes. Les volumes mesurés sont faibles (10 à 70 par mois) ; un trajet n'est ajouté que s'il a une vraie difficulté à expliquer.
- Neuf guides (`src/lib/guides.ts`, `/guides/…`) : question, réponse directe, détail, sources.
- Partenaires (`/partenaires`) : hôtels, conciergeries, tour-opérateurs. Distinct de `/vtc-entreprise`. En `noindex` : le statut des apporteurs d'affaires reste à valider par l'avocat.
- Réservation au premier écran (`components/booking-start.tsx`) sur les villes, gares, aéroports et trajets desservis. Le trajet saisi passe à `/reserver` par la mémoire de la page, jamais par l'adresse.
- Durées : service public d'itinéraire de l'IGN, sans clé, relues chaque mois, annoncées « hors circulation ». Rien n'est affiché s'il ne répond pas.

## Données structurées
Toutes les pages publiques déclarent `Organization` (`/#organisation`) et `WebSite` (`/#site`). Chaque page a `WebPage` (`<adresse>#page`), relié à son fil (`#fil`). L'accueil porte `Service` (`/#reservation`), dont la zone est celle des départements réellement desservis. `FAQPage` : seulement des questions visibles.

## Accès des moteurs
`robots.txt` : mêmes règles pour tous, avec `OAI-SearchBot` nommé. Espaces privés, comptes et API interdits. Autoriser la lecture ne garantit ni indexation, ni classement, ni citation.

## Relecture
Relire les sources une fois par trimestre, puis changer `checked`. Ne jamais changer cette date sans relecture.
