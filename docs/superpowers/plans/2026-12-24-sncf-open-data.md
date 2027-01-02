# SNCF Open Data — repli à court terme

> Plan de développement isolé : test-first et validation pilote avant toute intégration.

**Goal:** Fournir au chauffeur une consultation explicite d'une arrivée ferroviaire, sans clé ni abonnement, lorsque la clé Navitia n'est pas configurée.

**Architecture:** Une option Preview désactivée par défaut utilise le flux public SIRI Estimated Timetable Lite publié par SNCF via le PAN. Un parseur XML strict et borné associe un numéro commercial, un code UIC de gare et la date d'arrivée prévue en heure de Paris. Les résultats anciens sont seulement théoriques, l'absence ne signifie pas une annulation. Aucun envoi de requête par numéro de train, donnée personnelle, écriture de réservation ou déploiement.

## Contraintes

- Source officielle: https://transport.data.gouv.fr/datasets/horaires-sncf?locale=fr ; ODbL attribution, données transitoires consultées uniquement, pas de redistribution en base ni de récupération systématique.
- SIRI Beta, limité aux services sélectionnés par le fournisseur autour de l'heure courante. Périmètre garanti TGV/IC uniquement. Le futur à 151 jours nécessite un index GTFS séparé ou Navitia.
- Ne pas consommer le GTFS national (4.8 MB ZIP, 77 MB décompressés) à chaque clic. Aucune récurrence, pas de cron.
- Priorité au jeton SNCF existant, aucun repli sur quota/erreur si un jeton est configuré. Seul `RELAIS_PILOT_SNCF_OPEN_DATA=1`, dans Preview pilote avec `RELAIS_PILOT_TRANSPORT_LOOKUP=1`, action chauffeur authentifiée existante.
- XML sûr (DTD refusée, taille et délai bornés), dates explicites et fuseau Europe/Paris. Horloge du flux récente et horloge de chaque trajet vérifiées indépendamment avant ETA. Ne rien inférer si statut non fourni. Référence/réservation inchangées.

## Plan

1. Ajouter des tests de bout en bout mockés à transport-arrival.test.ts (exactitude train/gare/jour/mode, absence de clé, flag off, priorité Navitia, timeout, XML malformé/DTD, horloges anciennes, incertitude, ambiguïté et passage minuit), observer l'échec.
2. Implémenter l'adaptateur SIRI strict avec `saxes` et `TransportResult`, URL fixe sans identifiant et limite de 8 MiB en mémoire. Préserver la limite de requêtes chauffeur et cache court existant. Rejouer les tests.
3. Afficher source SNCF Open Data et avertissement de couverture, attribution source ODbL. Documenter l'activation opt-in et la future architecture d'index GTFS.
4. Vérifier tout `pnpm -r test`, typecheck et build pilote ; aucun partage/commit distant/deploy avant le retour au parent.
