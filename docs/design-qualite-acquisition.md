# Design, qualité et acquisition · Relais VTC

Cette configuration complète le travail de Claude ; elle ne change pas la charte, les pages, les dépendances applicatives ou la production.

| Outil | Usage dans le projet |
|---|---|
| Frontend Design | Hiérarchie visuelle, composants, états et animations au service du parcours. |
| Playwright | Parcours navigateur, vues mobiles et captures de référence. |
| Context7 | Rechercher la documentation correspondant à la version des outils, puis recouper avec la documentation de l'éditeur. |
| Figma (optionnel) | Lire la maquette et les jetons approuvés si l'accès est fourni. Non connecté ici. |
| Lighthouse / Search Console | Mesures de laboratoire et données terrain / visibilité. Aucun compte connecté par cette proposition. |
| GA4 / Google Ads (à valider) | Mesure des résultats métier et acquisition, avec consentement adapté. Aucun tag, compte ni budget activé. |

Claude Code: ouvrir la branche, consulter **/plugin**, puis vérifier les trois plug-ins proposés dans le projet et les activer si Claude le demande. Les commandes de travail sont **/relais-design-motion**, **/relais-qualite-technique**, **/relais-seo-local** et **/relais-marketing-mesure**. L'installation effective dépend de la session Claude Code et de ses autorisations.

## Premier lot à donner à Claude
Vérifie d'abord le parcours réservation publique sur téléphone. Préserve la charte. Propose un avant/après sur la fiche du chauffeur, les étapes de saisie et la confirmation. N'introduis pas de dépendance d'animation si CSS suffit. Présente un relevé de performances et d'indexabilité sur cette page, les tests du parcours, et une mesure qui distingue demande créée et réservation confirmée. Utilise uniquement des données fictives. Ne déploie rien.

## Références officielles
- [Plug-ins Anthropic](https://claude.com/marketplace/plugins) et [configuration de projet](https://code.claude.com/docs/en/settings).
- [Animations web et réduction du mouvement](https://motion.dev/docs/react-accessibility) et [animations natives accessibles](https://docs.swmansion.com/react-native-reanimated/docs/guides/accessibility/).
- [Web Vitals](https://web.dev/articles/vitals?hl=fr), [référencement JavaScript](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics) et [sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
- [Mesure des événements GA4](https://developers.google.com/analytics/devguides/collection/ga4/reference/events?hl=fr) et [mesure d’audience et traceurs, CNIL](https://www.cnil.fr/fr/cookies-solutions-pour-les-outils-de-mesure-daudience).
