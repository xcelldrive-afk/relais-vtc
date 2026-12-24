# Accès Android pilote — plan de sécurité

**But :** préparer un point d’accès séparé pour le pilote Android, sans modifier la protection Vercel du site web existant et sans secret Vercel dans l’APK.

**Approche :** une adresse Preview dédiée, une barrière d’accès serveur à code fort (remis hors de l’APK), cookie signé HttpOnly/Secure/host-only et expirant après sept jours ; les autorisations Relais VTC existantes continuent de gérer les comptes. Le choix du domaine et toute exception de protection restent soumis à vérification et autorisation avant publication. Aucune base de production.

- [ ] Tests : hôte dédié sans configuration refusé ; mauvais code refusé ; code valide donne un cookie limité à l’hôte ; cookie altéré/expiré refusé ; URL de retour fixe ; hôtes existants inchangés ; accès aux API bloqué sans cookie.
- [ ] Implémenter le garde dans `apps/web/src/lib/mobile-pilot-gate.ts`, compatible Edge/Web Crypto ; appeler ce garde depuis `middleware.ts` avec un matcher global, préserver les anciens contrôles de session sur les mêmes routes.
- [ ] Tester le garde avec une requête locale synthétique, puis CI complète ; ne publier ni activer l’exception sans preuve de rejet des requêtes anonymes.
- [ ] Avant d’activer l’accès mobile réel, corriger la révocation des jetons GPS côté serveur et tester la route native avec un jeton limité à la course ; pas de dérogation API tant que ce contrôle manque.
- [ ] Vérifier la connexion réelle, l’absence d’indexation, le fonctionnement sur Android et les notifications FCM ; ne distribuer qu’un APK privé après les contrôles.
