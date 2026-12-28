# Contrôle hebdomadaire du référencement (15 minutes, le lundi)

1. **Administration → Visites et demandes** (7 jours) : arrivées par moteur et par IA, demandes, confirmées. Noter les totaux dans le tableau de suivi.
2. **Google Search Console** : Performances (requêtes, impressions, clics, pages) sur 7 jours ; Indexation → Pages (indexées, exclues et motif) ; Signaux Web essentiels ; Améliorations (fil d'Ariane, questions). Reporter les chiffres. Une page n'est dite « indexée » que si la Search Console le montre.
3. **Bing Webmaster Tools** : performances de recherche, IndexNow (adresses reçues), erreurs d'exploration.
4. **Robot d'audit** : `cd apps/web && node scripts/seo-audit.mjs https://relais-vtc.fr sortie.json`. Zéro anomalie attendue. Sinon corriger avant tout nouveau contenu.
5. **Territoires** : nouveau chauffeur vérifié ? Ouvrir la page de sa ville, vérifier titre, prix, plan du site, puis envoyer le plan par IndexNow (même écran d'administration). Demander l'inspection de l'adresse dans la Search Console.
6. **Assistants IA** : poser trois questions fixes (« Comment réserver un VTC à Nantes ? », « Où retrouver son chauffeur à l'aéroport de Nantes ? », « Quel VTC pour 7 personnes à Nantes ? ») et noter si relais-vtc.fr est cité, sans en tirer de promesse.
7. **Une seule action** décidée pour la semaine, avec sa date de mesure.

## Accès
- Search Console et Bing : comptes de Mehdi. Codes de validation à poser dans Vercel (Production) : `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`, puis redéployer.
- L'API d'indexation Google n'est pas utilisée : elle est réservée aux offres d'emploi et aux directs vidéo.
- Aucun nom, téléphone, e-mail ni adresse de passager ne sort vers un outil d'analyse.
