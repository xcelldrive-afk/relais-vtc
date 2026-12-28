# Réservation confirmée aussitôt (demande de Mehdi du 28/12/2026)

Migration 0117. Version de test seulement : rien n'est en ligne sur relais-vtc.fr.

## Pour le client
- Le formulaire dit avant l'envoi si la confirmation est immédiate, ou si le chauffeur doit répondre.
- Confirmée : la course est réservée, le prix est figé, l'e-mail part, l'agenda du chauffeur est bloqué.
- Sinon : demande ordinaire, avec les délais habituels (1 h, ou 15 min si le départ est à moins de 3 h) avant de pouvoir choisir un autre chauffeur.

## Quand la confirmation est immédiate
Toutes ces conditions sont vérifiées par la base au moment de l'envoi, avec un verrou par chauffeur : deux clients ne peuvent pas prendre le même créneau.
1. Le chauffeur a laissé le réglage actif et le départ est au-delà de son délai : 3 h par défaut (1, 3, 12 ou 24 h au choix).
2. Il est libre : absences, agenda personnel, autres courses et temps de route entre deux courses.
3. Il a une voiture déclarée, avec assez de places et de bagages, et les options demandées.
4. Le départ est dans son département ou à 40 km au plus d'un lieu connu de sa zone.
5. Le prix vient d'un vrai calcul de route, jamais d'une estimation.

## Pour le chauffeur
- Notification « Nouvelle course confirmée ».
- Il garde la main : **Profil → Confirmation automatique** pour changer le délai ou répondre lui-même à chaque demande.
- « Je ne peux pas la faire » : la course est proposée à tous les collègues qui peuvent la prendre ; le premier qui accepte l'obtient. Impossible à moins de 70 min du départ : il appelle alors le client.
- Le client voit « Nous cherchons votre chauffeur ». Sans collègue après une heure, il peut choisir un autre chauffeur.

## À faire valider
- Par l'avocat : la confirmation automatique au nom d'un chauffeur indépendant, et le fait qu'il puisse la couper librement.
- Par Mehdi : accord pour appliquer 0116 et 0117 à la vraie base, après une sauvegarde.
