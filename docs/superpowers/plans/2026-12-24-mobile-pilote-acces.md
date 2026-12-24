# Accès Android pilote — plan de sécurité

**But :** préparer un point d’accès séparé pour le pilote Android, sans modifier la protection Vercel du site web existant et sans secret Vercel dans l’APK.

**Approche :** une adresse Preview dédiée, une barrière d’accès serveur à code fort (remis hors de l’APK), cookie signé HttpOnly/Secure/host-only et expirant après sept jours ; les autorisations Relais VTC existantes continuent de gérer les comptes. Le choix du domaine et toute exception de protection restent soumis à vérification et autorisation avant publication. Aucune base de production.

- [ ] Tests : hôte dédié sans configuration refusé ; mauvais code refusé ; code valide donne un cookie limité à l’hôte ; cookie altéré/expiré refusé ; URL de retour fixe ; hôtes existants inchangés ; accès aux API bloqué sans cookie.
- [ ] Implémenter le garde dans `apps/web/src/lib/mobile-pilot-gate.ts`, compatible Edge/Web Crypto ; appeler ce garde depuis `middleware.ts` avec un matcher global, préserver les anciens contrôles de session sur les mêmes routes.
- [ ] Tester le garde avec une requête locale synthétique, puis CI complète ; ne publier ni activer l’exception sans preuve de rejet des requêtes anonymes.
- [ ] Avant d’activer l’accès mobile réel, corriger la révocation des jetons GPS côté serveur et tester la route native avec un jeton limité à la course ; pas de dérogation API tant que ce contrôle manque.
- [ ] Vérifier la connexion réelle, l’absence d’indexation, le fonctionnement sur Android et les notifications FCM ; ne distribuer qu’un APK privé après les contrôles.

## Préparation de la mise en service

- Hôte réservé : `relais-vtc-mobile-pilote-goloire-cab.vercel.app`. S’il n’a pas été attribué et vérifié dans Vercel, ne pas configurer l’URL Expo et ne pas compiler. Même sans variables, le code refuse cet hôte.
- `RELAIS_MOBILE_PILOT_HOST`, `RELAIS_MOBILE_PILOT_GATE_CODE` et `RELAIS_MOBILE_PILOT_COOKIE_SECRET` : strictement Preview de la branche pilote ; codes distincts générés hors dépôt. Le code est remis aux testeurs privés, cookie 7 jours, rotation de la clé pour fermer toutes les sessions. Ne rien mettre dans l'APK ni dans `EXPO_PUBLIC_*` sauf l’adresse HTTPS non secrète.
- Facultatif `RELAIS_MOBILE_PILOT_NATIVE_GPS=1` : seulement après sauvegarde, migration 0083 sur la base pilote isolée, vérification de la révocation serveur et test HTTP. POST/DELETE sur `/api/position` exact sans requête URL, Bearer v2 ; le handler refuse tout jeton invalide, périmé ou révoqué. Ne pas ouvrir les autres API.
- Réserver l’hôte, vérifier les règles d’accès Vercel (un domaine custom peut être public), tester le portail hors réseau privé avant de rendre cette adresse accessible ; le site actuel reste protégé. Le portail interdit les espaces admin/entreprises depuis ce domaine.
- Autorisation de la migration 0083 : efface seulement les dernières positions GPS anciennes non consenties et nécessite de réactiver le partage. Aucun historique, chauffeur, compte, course ou paiement modifié. Tester la base isolée et contrôler les comptes/courses avant/après.
