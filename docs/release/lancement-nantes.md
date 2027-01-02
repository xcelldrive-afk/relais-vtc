# Ouvrir la réservation à Nantes

## Pages prêtes (version de test, invisibles pour Google)
- `/chauffeurs/nantes` : VTC à Nantes. Vise « vtc nantes » (environ 720 à 1 600 recherches par mois en France début 2026, Ubersuggest).
- `/chauffeurs/nantes/aeroport-nantes-atlantique` : vise « vtc nantes aéroport » (environ 110 à 170 par mois).
- `/chauffeurs/nantes/gare-de-nantes`.

- `/chauffeurs/departement/loire-atlantique` : annuaire du département.

Les autres villes et départements : voir [annuaire-territoires.md](annuaire-territoires.md).

Une page par intention, pas de variantes presque identiques. Une page n'existe que si un chauffeur vérifié, listé, avec tarifs, est réservable.

## Ce que les moteurs lisent
- Réponse en tête de page, questions visibles avec réponses courtes, prix réels gare-aéroport calculés avec la grille de chaque chauffeur.
- Données structurées : fil d'Ariane, liste des chauffeurs (TaxiService), questions. Le texte est le même que sur la page.
- Aucun avis, aucune note, aucun prix écrit à la main. Le prix disparaît si l'itinéraire n'est qu'une estimation.
- Sources des repères : nantes.aeroport.fr, garesetconnexions.sncf, metropole.nantes.fr, economie.gouv.fr (voir `lib/local-content.ts`). À relire deux fois par an.

## Verrou d'indexation
Rien n'est indexé tant que ces trois conditions ne sont pas réunies : production, `NEXT_PUBLIC_SITE_URL` sur l'adresse définitive, `RELAIS_INDEXATION=1`. Le pilote reste toujours invisible.

## Avant d'ouvrir
1. Adresse du site : choisir et acheter le nom de domaine. `relais-vtc.fr` était libre le 25/12/2026, `relaisvtc.fr` est pris.
2. Fiches réelles : au moins un chauffeur avec véhicule, photo, tarifs et ville. Aujourd'hui sur le pilote, aucun compte n'a les deux (véhicule et tarifs).
3. Mentions légales : compléter les champs entre crochets et retirer « Version de travail ».
4. Juridique : centrale de réservation, conditions générales, clause d'absence (75 %) et d'attente, médiateur de la consommation.
5. Production ([étapes](mise-en-production.md)) : base distincte du pilote avec toutes les migrations, comptes (Neon Auth), alertes par e-mail (Brevo), tâche planifiée. Le bandeau « Version de test » est à retirer le même jour.
6. Aucun paiement en ligne au départ : règlement direct au chauffeur.
7. Search Console et Bing Webmaster Tools : ajouter le site, envoyer le plan du site, demander l'indexation des trois pages.
8. Fiche Google : même nom, même téléphone et même zone que sur le site.

## Ne pas se faire concurrence
XCELL a déjà quatre sites visant « vtc nantes » (nanteschauffeurprive.fr, reserver-vtc-nantes.fr, chauffeur-vtc-nantes.fr, goloire-cab.fr). Relais VTC doit se distinguer : choisir parmi plusieurs chauffeurs et comparer leurs prix. Ne pas recopier les textes des autres sites.

## Suivi
Positions et clics des trois pages à 2, 6 et 12 semaines. Citations dans ChatGPT, Gemini, Perplexity et Google : vérifier à la main cinq questions par mois. Aucune visibilité n'est garantie.
