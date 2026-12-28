# Contenu et réservations : Grand Ouest d'abord (demande de Mehdi du 28/12/2026)

## Règle de publication
Une page est proposée aux moteurs seulement si les quatre conditions sont vraies :
1. un chauffeur vérifié et réservable couvre la ville ; les guides généraux et les trajets n'en ont pas besoin (décision de Mehdi du 28/12/2026 pour les trajets), ni les régions, départements et grandes villes qui ont un contenu propre (voir `pages-regionales.md`) ;
2. son contenu lui est propre : aucun texte repris d'une autre page (`src/lib/grand-ouest.test.ts` le contrôle) ;
3. chaque renseignement local a une source officielle et une date de relecture, visibles sur la page ;
4. les prix viennent des grilles réelles des chauffeurs ; sinon aucun prix.
Tant qu'une condition manque, la page reste ouverte aux visiteurs, en `noindex, follow`, hors du plan du site.

## Ce qui existe
- Villes préparées (`src/lib/city-guides.ts`) : Saint-Nazaire, La Baule, Angers, La Roche-sur-Yon, Les Sables-d'Olonne, Rennes, Tours, La Rochelle, Brest. Nantes a ses propres repères.
- Vingt-neuf trajets (`src/lib/trips.ts` pour le Grand Ouest, `src/lib/trips-france.ts` pour le reste, `/trajets/…`), dans onze régions. Pas une page par couple de villes : 35 au plus, chacun avec une vraie difficulté à expliquer et une source officielle.
- Trajet sans chauffeur : la page est proposée aux moteurs, écrit qu'aucun chauffeur n'y est réservable, et n'affiche ni prix ni formulaire. Dès qu'un chauffeur vérifié couvre la ville de départ, prix et réservation apparaissent seuls.
- Trajets reliés depuis leur région et leur département.
- Seize guides : neuf pour préparer sa course (`src/lib/guides.ts`), sept pour choisir entre taxi, Uber et chauffeur privé (`src/lib/guides-choix.ts`). Question, réponse directe, détail, sources. Mots-clés visés : `mots-cles.md`.
- Ces guides sont reliés depuis l'accueil, les régions et les départements.
- Partenaires (`/partenaires`) : hôtels, conciergeries, tour-opérateurs. Distinct de `/vtc-entreprise`. En `noindex` : le statut des apporteurs d'affaires reste à valider par l'avocat.
- Réservation au premier écran (`components/booking-start.tsx`) sur les villes, gares, aéroports et trajets desservis. Le trajet saisi passe à `/reserver` par la mémoire de la page, jamais par l'adresse.
- Durées : service public d'itinéraire de l'IGN, sans clé, relues chaque mois, annoncées « hors circulation ». Rien n'est affiché s'il ne répond pas.

## Données structurées
Toutes les pages publiques déclarent `Organization` (`/#organisation`) et `WebSite` (`/#site`). Chaque page a `WebPage` (`<adresse>#page`), relié à son fil (`#fil`). L'accueil porte `Service` (`/#reservation`), dont la zone est celle des départements réellement desservis. `FAQPage` : seulement des questions visibles.

## Accès des moteurs
`robots.txt` : mêmes règles pour tous, avec `OAI-SearchBot` nommé. Espaces privés, comptes et API interdits. Autoriser la lecture ne garantit ni indexation, ni classement, ni citation.

## Relecture
Relire les sources une fois par trimestre, puis changer `checked`. Ne jamais changer cette date sans relecture.
