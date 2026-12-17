---
name: relais-marketing-mesure
description: Préparer acquisition, pages de conversion et mesure des réservations, inscriptions chauffeur et leads B2B.
---

- Séparer trois parcours : passager (devis → réservation confirmée), chauffeur (inscription → vérification → première course), entreprise (formulaire → lead qualifié → première réservation). Une promesse crédible et un appel à l'action principal par page.
- Prévoir un dictionnaire avec état serveur, source et responsable : quote_requested, booking_confirmed, driver_signup_completed, b2b_lead_submitted. Utiliser purchase et un transaction_id opaque uniquement pour un achat confirmé si l'intégration GA4 est validée ; dédupliquer rafraîchissements ou rejeux. Réconcilier avec le nombre réel de réservations, les annulations et la marge.
- Séparer mesures de démo et production. Ne jamais transmettre aux outils publicitaires d'adresse de prise en charge, numéro, e-mail, notes client, jeton ou URL contenant des données. Tester consentement accepté, refusé et retiré avant activation ; ne pas supposer une exemption.
- Proposer un test à la fois, avec hypothèse, indicateur, fenêtre, seuil et décision. Suivre coût par réservation confirmée et par lead qualifié, pas seulement clics ; campagnes, tags et budgets restent désactivés tant qu'ils ne sont pas approuvés.
