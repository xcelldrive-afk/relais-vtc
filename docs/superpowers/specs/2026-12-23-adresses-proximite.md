# Adresses proches — pilote uniquement

- Un bouton facultatif utilise la position ponctuelle approximative du navigateur, sans stockage ni suivi continu ; refus ou indisponibilité n'empêchent pas la recherche.
- Google Places Autocomplete (New) avec `origin`, `locationBias`, français et France ; distance à vol d'oiseau, tri stable des suggestions retournées. Détails du lieu sélectionné seulement, attribution visible, jeton de session par champ, clé serveur dédiée et activation explicite. IGN reste le repli sans clé et utilise le biais lat/lon et le même tri.
- La recherche est en POST sans mise en cache pour éviter de mettre la position en URL. Les requêtes anciennes sont annulées. Les coordonnées ne sont pas envoyées avant action explicite ; pas de données de recherche dans les logs applicatifs.
- Routes existe déjà ; vérifier la clé dédiée et la configuration de quota du projet de préproduction avant des appels réels. Pas de changement production ni de nouvelle migration ; les contrôles ne font pas d'appel réel Google.
- Les conditions EEE Google, attribution et conservation des données pour la transaction doivent être contrôlées avant activation. Garder l'option désactivée par défaut ; établir les quotas et restrictions API dans Google Cloud avant publication.
