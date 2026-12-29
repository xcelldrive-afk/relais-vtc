# Interface épurée du pilote

Branche `ux/pilote-interface-epuree`, partie de `release/pilote-chauffeurs-v1` (75fc6a3). Aucune migration, aucun changement de prix, de droits ou de données.

## Principes
- Une seule chose forte par écran : le panneau vert profond (prochaine course, accueil public). Le reste est calme.
- Une surface par liste, séparée par des filets (`components/ui.tsx` : `group`, `Row`), pas une carte par ligne.
- Le fil du trajet (`RouteLine`) sert partout où il y a un départ et une arrivée.
- Trois boutons seulement : `btn.primary`, `btn.secondary`, `btn.quiet`. Une action principale par écran.
- Pas de petites majuscules, pas de flèches décoratives, pas d'apparition animée des blocs.
- Icônes : `components/icons.tsx`, trait de 1,6.

## Navigation
`WorkspaceShell` : menu latéral à partir de 1024 px, barre du bas sur téléphone (4 onglets et Menu), rien en plein écran. Pages `/espace/menu` et `/admin/menu`.

## Couleurs
Fond #F7F7F4 (au lieu de #F4F3EF), séparations #E2E1DB, contour des champs #8B948F (3:1). Vert, ambre et polices inchangés. À reporter dans le Design System et la maquette.

## Corrections faites au passage
- `web-push` 4 n'a pas d'export par défaut : les notifications du navigateur ne partaient jamais.
- « \n » affiché en clair dans le bandeau de `/reserver`.
- Fiche course et cartes de visite : débordement sur téléphone.
- Lien « Agenda du réseau » du menu admin : 404 sans course précise, retiré.
- Tutoiement dans l'espace passager.
- Test SQL 0080 : à lancer avant 0083, qui remplace les fonctions testées (`rehearse-0080-0124.pglite.mjs`).

## Finitions (`amelioration/pilote-finitions`)
- Hôte mobile : les fichiers `/_next/static/` gardent leur cache ; pages et API restent `private, no-store`.
- « Coller une demande » annonce le service réellement utilisé et masque les captures quand Mistral remplace Anthropic (il ne les lit pas).
- Saisie chauffeur : `RouteAddressFields` (un seul accord de position, bouton d'inversion), comme côté client.
- `MonthNav` pour les pages par mois ; documents en une liste ; « Mes chiffres » sans pavés ; un seul chevron pour tous les blocs à déplier.
- Champs de formulaire : marge de défilement, pour que le bouton collant ne cache plus le champ à compléter.

## Tous les écrans (`ux/pilote-parcours-client`)
- `Back`, `Tabs`, `SearchForm`, `MonthNav` (`components/ui.tsx`) remplacent les retours, filtres, recherches et choix de mois écrits à la main.
- Les grands bandeaux sombres deviennent de simples titres. Le vert profond reste réservé à la prochaine course, au suivi et aux pages publiques.
- Pièces en liste à déplier, échéances des véhicules en lignes, offres et réservations avec `RouteLine`.
- Page chauffeur : la barre de prix ne se colle en bas que lorsque le trajet est complet.
- Vouvoiement rétabli dans « Mes réservations » et les messages de l'espace passager.

## Accessibilité et grand écran (`qualite/pilote-accessibilite`)
- Contrôle axe-core sur 46 pages, en clair et en sombre, à 390 px : aucun défaut relevé.
- Bandeau de test et barre du haut placés dans des repères ; barres du graphique mensuel lisibles par un lecteur d'écran.
- Une seule taille de titre de page. Profil, tarifs et messages sur deux colonnes à partir de 1024 px.
- Envoi web-push vérifié en local (chiffrement, signature VAPID, code 410) ; reste à essayer sur un vrai téléphone.

## Saisie gardée après un refus

React vide un formulaire après chaque envoi, même refusé. `FormGuard`, posé dans la mise en page, annule cette remise à zéro quand une erreur est affichée dans le formulaire ; après un succès, il repart à zéro comme avant. Un formulaire dont une liste est pilotée par React (`<select value>`) porte en plus `{...keepInput}` : un test le vérifie pour tous les écrans.

## Recherche unique

**Menu → Rechercher** (`/espace/recherche`) : courses de toutes dates, clients, documents et pages de l'appli, dix résultats par rubrique. Tous les mots doivent être présents, sans tenir compte des accents ; un téléphone se cherche avec ou sans indicatif. Lecture sous RLS : un collègue ne trouve ni les clients ni les prix d'un autre. L'onglet Courses y renvoie quand sa propre recherche ne trouve rien, car elle ne regarde que la vue ouverte.

## Côté client, côté chauffeur

Une seule adresse, deux sites (`lib/site-space.ts`). **Client** (vouvoiement, fond clair) : `/`, `/reserver`, `/chauffeurs`, `/passager`, `/vtc-entreprise`. **Chauffeur** (tutoiement, bandeau vert profond) : `/chauffeur`, `/simulateur`, `/connexion`, `/inscription`. Un seul lien discret mène de l'un à l'autre, en bas de page. Les pages de connexion suivent `?espace=`. L'appli installable suit aussi : passager depuis une page client, chauffeur ailleurs.

- **Accueil** (`home-hero.tsx`, `lib/fibres.ts`) : la carte des gares et aéroports, chacun à sa position réelle, dans le panneau vert profond. Des fibres de lumière partent de la recherche vers chaque lieu ; taper un lieu ou survoler une région allume son chemin. Dessin en code (canvas), arrêté dès que rien ne bouge. **Votre course** (`night-ride.tsx`, dessin dans `lib/night-drive.ts`) : une voiture part de l'aéroport au crépuscule, passe un pont puis la ville la nuit, et arrive à une maison au lever du jour, au rythme du défilement. Quatre étapes, toujours écrites dans la page. Aucune photo ni vidéo : tout est dessiné en code, et le dessin se charge à l'approche. Il s'allège tout seul sur un appareil lent. Mouvement réduit ou fenêtre basse : une image fixe et les quatre étapes à la suite ; sans script, les étapes seules. Page chauffeur : le relais entre deux chauffeurs ouvre la page, avec le même faisceau. Idée de départ : le modèle « Energy Fibres » de MotionSites, réécrit pour Relais VTC. Les films en images de synthèse ont été retirés le 28 décembre 2026 à la demande de Mehdi (qualité insuffisante) ; ne pas en remettre. Une vraie photo ou vidéo d'un véhicule pourra compléter.
- **Tableau des départs** : prix calculés avec les tarifs réels des chauffeurs ; les lignes se retournent une fois à l'arrivée à l'écran.
- Mouvement réduit ou script absent : tout le texte et les dessins sont affichés dans leur état final.
- Référencement : une définition du service, un prix réel en une phrase, des questions visibles reprises dans les données structurées, une seule fiche éditeur identique aux mentions légales. Nantes sans chauffeur réservable reste utile, sans être proposée à Google.
