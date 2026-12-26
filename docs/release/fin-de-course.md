# Fin de course (0095)

## Course oubliée
- Une course restée à « Client à bord » plus longtemps que le trajet prévu (1 h si inconnu) plus une heure apparaît en tête de l'accueil : « Course à terminer ».
- Un seul rappel par course, dans la cloche et sur le téléphone. Il part avec les relances (`/api/cron/relances`, ou au passage d'un client ou d'un chauffeur connecté).
- Rien n'est terminé à la place du chauffeur : la clôture crée les factures.

## Facture du client
- Dès la course terminée (ou « client absent » facturé), bouton « Télécharger la facture » sur la page de suivi et dans l'historique du compte passager.
- C'est la facture du chauffeur qui détient le client. La facture de sous-traitance entre chauffeurs n'est jamais montrée.
- Remise seulement si la société est complète (adresse, SIRET, TVA, forme juridique, nom ou capital). Sinon le chauffeur est averti sur la fiche, et le client ne voit rien.
- E-mail « Votre facture est disponible » pour une réservation faite en ligne, une fois Brevo activé. Jamais sur le pilote.
- Plateformes et assistance : hors de ce circuit.
- Toujours en « MODE TEST ».

## Vérifications
- SQL : `packages/db/tests/0095_ride_closing.sql`. Web : `suivi/[token]/facture/route.test.ts`, relances, e-mails.
- Joué en local : course partagée à 70 €, client 70 €, chauffeur 54,95 €, partageur 10,31 €.
- Pas encore vérifié : vrai téléphone, vrai e-mail.
