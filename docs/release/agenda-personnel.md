# Agenda personnel du chauffeur (0101)

## Ce que fait la liaison
- Mon agenda, « Mes rendez-vous privés » : le chauffeur colle l'adresse iCal privée de son agenda Google, Apple ou Outlook. Aucun compte Google à autoriser, aucune clé à créer.
- Ses heures occupées apparaissent dans son agenda, sur la fiche d'une demande ou d'une course à la même heure, et sur les courses proposées par ses collègues.
- « Refuser ces demandes » : sa page de réservation et la comparaison des prix ferment alors ces heures (rendez-vous en cours, ou qui commence dans l'heure). Désactivé au départ.

## Données
- L'adresse ouvre tout l'agenda du chauffeur : chiffrée (AES-256-GCM, clé dérivée du secret de session), jamais réaffichée ni journalisée.
- Gardé : début et fin. Jamais le titre, le lieu ni les invités. Tout est effacé au retrait ou au changement d'agenda.
- Changer `NEON_AUTH_COOKIE_SECRET` rend les adresses illisibles : chaque chauffeur doit recoller la sienne. L'écran le lui dit.

## Lecture
- Seuls `calendar.google.com`, `*.icloud.com` (adresses publiées) et `outlook.*.com` sont interrogés, en HTTPS, 8 s et 6 Mo au plus. Une redirection vers ailleurs est refusée.
- Deux mois à venir, répétitions, exceptions et changement d'heure compris (bibliothèque `ical.js` 2.2.1, licence MPL-2.0).
- Ignorés : journées entières, événements « disponible » ou annulés, et nos propres courses recopiées.
- Relecture au plus toutes les 15 min : à l'ouverture de l'agenda, au passage d'un client ou d'un chauffeur connecté, et avec `/api/cron/relances`. Google peut mettre plusieurs heures à publier un changement.
- En panne : les heures connues restent, les essais s'espacent, le chauffeur est averti après 3 échecs.

## Vérifications
- SQL : `packages/db/tests/0101_calendar_import.sql`. Web : `lib/calendar/{busy,import,days}.test.ts`, offres, planificateur.
- Joué en local avec un agenda fictif, à 390 px (clair et sombre) et 1280 px.
- Pas encore vérifié : un vrai agenda Google, Apple ou Outlook.
- Pas encore branché : la présélection des chauffeurs par l'administrateur, qui ignore ces heures.
