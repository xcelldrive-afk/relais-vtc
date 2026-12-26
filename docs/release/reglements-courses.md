# Règlement des courses (0105)

- À la fin d'une course (ou client absent), le chauffeur qui facture note comment son client a réglé : espèces, carte, virement, chèque, autre, ou « Pas encore ». La date se corrige.
- Page « Règlements de mes courses » (Mes documents, menu) : à encaisser, à noter (60 derniers jours), reçu ce mois-ci par moyen.
- Relance par WhatsApp, SMS ou e-mail : le texte est prêt, le chauffeur le relit et l'envoie lui-même.
- L'export CSV du mois indique la date et le moyen de règlement.

## Règles
- Sans réponse du chauffeur, une course est « à noter ». Elle n'est jamais présentée comme impayée.
- Montant : facture du client, attente facturée comprise, moins le prix déjà réglé en ligne (test).
- Hors circuit : plateformes, sociétés d'assistance, courses faites pour un collègue. Le collègue ne voit ni le montant ni le règlement.
- Pense-bête privé : aucun encaissement, aucune écriture au registre, rien pour l'administrateur.

## Vérifications
- SQL : `packages/db/tests/0105_ride_payments.sql`. Web : `lib/rides/payments.test.ts`, `lib/documents/list.test.ts`.
