# Assistant conversationnel de réservation — plan pilote

**But.** Un assistant répond aux demandes de réservation, recueille départ, destination, date et heure, passagers (enfants compris), bagages, siège auto/bébé et besoins complémentaires. Il constitue un dossier à vérifier par le chauffeur, sans inventer ni confirmer prix, disponibilité, course ou paiement.

## Règles fixées par Mehdi
- Relais VTC fonctionne sans WhatsApp. Chaque chauffeur décide individuellement s'il souhaite connecter son propre compte WhatsApp Business ; désactivé par défaut, choix révocable.
- Le réglage de souhait de connexion n'est pas une connexion authentifiée. Ne jamais afficher « connecté » avant la vérification Meta. Aucun accès aux chats ou contacts personnels.
- En pilote : aucun message réel, aucun paiement réel, aucune migration de production, aucun service facturé sans accord.
- Le chauffeur conserve la responsabilité du devis et de l'envoi de la réservation.
## Lots
- [ ] Lot A : choix explicite, stockage privé par chauffeur (RLS), interface authentifiée, flag Preview après migration. Tests du choix, session, isolation, refus/révocation ; fusion après CI et validation SQL.
- [ ] Lot B : conversation dans /reserver ; réutiliser readRideText et RideDraft, collecter seulement les données manquantes, distinguer zéro bagage d'une valeur inconnue et siège non demandé d'une réponse absente ; laisser la saisie manuelle et l'édition ouvertes. Tests : données incomplètes, date passée, changement d'adresse, enfants, interruption, doublons. Appeler le formulaire existant seulement après relecture ; ne pas créer la course ni calculer un prix dans le moteur.
- [ ] Lot C : transmettre au chauffeur un brouillon privé, avec options demandées explicites y compris types/quantités de sièges ; conserver validation des adresses, capacité, disponibilité, prix, consentement et anti-doublon.
- [ ] Lot D : connexion facultative via Meta Embedded Signup officiel, mapping unique et vérifié entre compte/numéro professionnel et chauffeur ; jetons chiffrés côté serveur. Consentement révocable, déconnexion et suspension immédiate côté backend. Webhooks signés, déduplication et reprise opérateur, limitation de débit et journal minimal. Vérifier conditions/coûts/éligibilité avant activation ; utiliser des messages fictifs sur le pilote.
- [ ] Lot E : test web/mobile, intégration et publication du pilote après sauvegarde, migration test et CI. Ne pas remplacer l'agent WhatsApp existant tant que l'adaptateur n'est pas vérifié.
