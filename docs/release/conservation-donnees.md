# Durées de conservation (décision de Mehdi du 27/12/2026)

| Donnée | Durée | Ce qui se passe ensuite |
|---|---|---|
| Demande sans course (sans réponse, devis non suivi, annulée) | 1 an après la date prévue | Nom, téléphone, adresses, messages et alertes effacés ; lien de suivi coupé. Si le client n'a que ça, sa fiche aussi. |
| Client sans course | 3 ans | Nom, téléphone, e-mail, société, notes, messages, signalements, nom affiché sur un avis et rattachement à un compte effacés. |
| Factures et écritures | 10 ans | Gardées telles quelles, avec les adresses de la course facturée. |

## Comment
- Chaque soir, `/api/cron/rappels` appelle `app.erase_old_data()` (migration 0114), 200 lignes au plus de chaque sorte. Relançable sans risque.
- Les lignes restent, les données sont remplacées par « effacé » : les prix, le registre et la numérotation ne bougent pas.
- Une facture, un devis libre ou une écriture protège la course. Un document libre modifié ou un compte rattaché depuis moins de 3 ans protège la fiche.
- Chaque passage qui efface quelque chose écrit les nombres au journal (`retention.erased`), sans nom.
- L'effacement demandé par un client (`client_erase`) efface maintenant aussi ses signalements, ses demandes de changement et le nom de son avis.

## Pas encore couvert
- Factures de plus de 10 ans : rien avant 2036.
- Devis libres et brouillons (`free_documents`), prospects, trajets d'entreprise jamais réservés : gardés tant que le chauffeur ou l'entreprise ne les supprime pas.
- Comptes inactifs (Neon Auth), sauvegardes de la base et e-mails chez Brevo : durées à régler chez chaque prestataire.
- Texte à relire par un juriste.
