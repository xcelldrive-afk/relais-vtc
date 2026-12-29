# Lot UX 3 — navigation et statistiques

Objectif : accéder immédiatement aux outils chauffeur/administrateur et lire les chiffres sur un écran étroit. Conserver routes et autorisations existantes, aucun changement de base, comptes, tarifs ou paiements.

Approche : filtrage local des groupes d’outils existants, sans requête réseau ni mélange des rôles, recherche insensible aux accents et aux espaces, compte des résultats annoncé. Le moteur de recherche métier existant reste distinct. Histogramme compact avec dernier mois visible et tableau équivalent, sans imposer un arrêt clavier par barre. Tableaux historiques défilables au clavier. Finitions de la carte agenda et des chiffres chauffeur. Aucune animation automatique ni dépendance ajoutée.

Plan : vérifier six tests rouges, mettre en œuvre les composants, vérifier typecheck/tests et Preview, demander accord avant fusion production.
