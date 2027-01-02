# Motion design des pages de transfert

Objectif : déployer le vocabulaire pictographique Relais VTC dans les pages nationales, locales et multilingues FR/EN/ES, jusque dans les cinématiques. Aucun prix, lien existant, texte SEO, données, garde ou paiement ne change.

Approche : composition de héros à deux colonnes sur grand écran, illustration originale du chemin entre départ, véhicule et destination, réservation prioritaire sur mobile. SVG décoratif non interactif, aucune fausse attribution ni géolocalisation ; pictogrammes appropriés (gare, aéroport, hôtel, adresse). Animation ponctuelle au chargement/à l'entrée, désactivée si mouvement réduit. Le récit horizontal existant devient une liste cinématique simple pour écrans étroits et ne monte ses écouteurs de scroll que si la media query le permet. Ajout des pictogrammes aux guides, cartes géographiques de navigation et contrôles de réservation. Préserver l'affichage sans JavaScript.

Plan : tests régressions rouges, implémentation ciblée, typecheck, suite complète et contrôle Preview sur pages publiques (aucune réservation). Accord utilisateur avant production.
