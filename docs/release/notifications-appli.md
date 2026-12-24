# Notifications natives de l'appli mobile (0082)

Branche `mobile/pilote-notifications-natives`, partie de `release/pilote-chauffeurs-v1` (e7a0816). Rien n'est appliqué ni publié.

## Ordre de mise en service
1. Accord de Mehdi, sauvegarde Neon, puis migration 0082 sur la base pilote seulement.
2. Fusion et nouvelle préversion protégée.
3. Projet Expo, clés Firebase et Apple (voir `apps/driver/README.md`), compilation, essai sur de vrais téléphones.

La version en ligne continue de marcher après la migration : elle ignore les appareils de l'appli. La migration doit passer avant le nouveau code.

## Limites
- Non essayé avec de vraies notifications : il faut les clés et un téléphone.
- Les accusés d'Apple et de Google sont relus au prochain envoi, au moins 15 minutes après.
- Une appli de version 1 affiche « Mets l'appli à jour ».
