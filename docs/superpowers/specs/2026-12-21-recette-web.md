# Vérifier le pilote compilé avec des requêtes locales

Une branche verte sur les seuls tests unitaires ne garantit pas que Next démarre ni que les pages chauffeur et admin restent protégées. Le contrôle lance un vrai build en mode pilote, puis exécute des GET anonymes depuis la machine de test. L'accueil, la création de compte, la connexion et le simulateur répondent avec le bon contenu, le badge pilote et le marqueur noindex. L'espace chauffeur, ses propositions, l'administration et le dispatch renvoient à la connexion, sans quitter le serveur local.

Cette recette automatique complète la recette navigateur et le test réel des codes e-mail, sans les remplacer. Elle ne s'exécute ni contre Vercel ni contre la production ; pas de compte créé, aucune écriture, aucun paiement ni envoi. Réutilisable localement et obligatoire en CI pour la branche pilote. Pas de nouvelle dépendance.
