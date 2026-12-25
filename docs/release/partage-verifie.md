# Parcours de partage : vérification de bout en bout (25/12/2026)

En local, avec une base jetable et trois chauffeurs fictifs. Aucun paiement, aucun message envoyé, rien de publié.

## Ce qui fonctionne

- Création d'une course, prix calculé et figé, partage au réseau ou à un collègue, avec 0 %, 10 % ou 15 % de commission.
- Deux chauffeurs acceptent en même temps : un seul l'obtient.
- Course de 35,51 € à 15 % : 0,78 € Stripe, 1,74 € plateforme, 5,21 € partageur, 27,78 € chauffeur. Registre équilibré.
- Course de 70 € à 0 % : 1,30 € Stripe, 3,44 € plateforme, 65,26 € chauffeur.
- Deux factures en mode test : transport (détenteur vers client) et sous-traitance (chauffeur vers détenteur). Le collègue ne peut pas ouvrir la facture du client.
- Avant acceptation, le collègue ne voit ni le client, ni son téléphone, ni le prix payé.
- Notifications à chaque étape ; retrait de l'offre, désistement, annulation et client absent.

## Ce qui a été corrigé

1. **Places du véhicule** : une berline de 4 places pouvait prendre une course de 6 passagers. Migration 0085.
2. **Collègue précis sans les places ou l'option** : l'offre partait sans que personne ne soit prévenu. Refus immédiat, avec la raison.
3. **Catégorie et bagages** : avertissement sur l'offre, sans blocage. La décision reste aux deux chauffeurs.
4. **Écran qui ne se met pas à jour** : avec Next.js 15.5, une page contenant un `<Suspense>` déjà affiché gardait parfois l'ancien contenu
   alors que la réponse était arrivée. `RenderNudge` (racine du site) provoque l'affichage à chaque réponse de page.
   Mesure locale sur la liste des offres : 11 échecs sur 80 sans lui, 0 sur 120 avec lui, 0 sur 80 sans `<Suspense>`.
5. **Montant annoncé à tort** : « tu touches … » restait affiché après une annulation ou un client absent, alors que rien n'est enregistré.
6. **Course déjà prise** : le bouton « Accepter » est remplacé par « Actualiser les offres ».
7. **Saisie perdue** : React vide un formulaire après un envoi refusé. `keepInput` la garde (partage, désistement, courses, mission, demande publique).
8. **Page introuvable** en français, et message de remerciement sans nom retiré côté collègue.

## Reste ouvert

- Client absent : aucun montant n'est enregistré, ni pour le chauffeur qui s'est déplacé, ni pour le détenteur. Règle à décider par Mehdi et à faire valider.
- Paiement par carte en mode test (Stripe) : non rejoué ici, faute de clés de test dans l'environnement local.
- Vrai téléphone et vrai compte en ligne : non vérifiés.
