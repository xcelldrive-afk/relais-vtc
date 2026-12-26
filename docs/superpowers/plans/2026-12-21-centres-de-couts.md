# Centres de coûts — plan d’implémentation

> Exécuter les étapes dans l’ordre et vérifier les résultats avant intégration au pilote.

- [x] Écrire le test SQL : deux sociétés, même code autorisé, doublon interne refusé, lecture réservant, gestion référent, accès révoqué.
- [x] Créer la migration 0043 ; rejouer les migrations et le test sur une base isolée.
- [x] Ajouter l’écran dédié par société : création et archivage côté référent, consultation côté réservant.
- [x] Vérifier compilation, tests et routes anonymes. Ne déclencher ni déploiement Production, ni course, ni paiement.
