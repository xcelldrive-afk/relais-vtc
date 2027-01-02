# Lien de suivi du client : agenda et nouvelle réservation

- « Ajouter à mon agenda » : course confirmée et à venir. Fichier pour iPhone et Outlook (rappel 2 heures avant), ou Google Agenda. L'événement contient les adresses, le dossier et le lien de suivi ; ni prix, ni téléphone.
- L'agenda ne suit pas les changements d'heure : la page invite à ajouter la course à nouveau. Le fichier garde le même identifiant, pour remplacer l'ancien événement dans les agendas qui le permettent.
- « Réserver à nouveau » et « Réserver le retour » : adresses, passagers et bagages repris, chez le chauffeur qui détient le client, même si un collègue a roulé. Prix recalculé et affiché avant l'envoi.
- Le lien peut être partagé : le nom, le téléphone et l'e-mail du client ne sont pas repris.
- Jamais proposé aux clients des plateformes, des sociétés d'assistance ou des partenaires.
- Client connecté : mêmes règles de compte que la page du chauffeur.

Aucune migration. Tests : `lib/rides/client-extras.test.ts`. Joué en local : demande de retour envoyée sans compte et avec compte.
Pas encore vérifié : ajout réel sur un iPhone, un téléphone Android et Outlook.
