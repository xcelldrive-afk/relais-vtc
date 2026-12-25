# Alertes d'une réservation en ligne (migration 0092)

| Moment | Chauffeur | Client (s'il a donné son e-mail) |
|---|---|---|
| Demande envoyée | téléphone + e-mail | « Votre demande est bien reçue », pas encore confirmée |
| Course confirmée | | « Votre course est confirmée » |
| Heure changée par le chauffeur | | « Nouvel horaire pour votre course » |
| Refus ou annulation par le chauffeur | | « Votre course n'aura pas lieu » |
| Annulation par le client | téléphone + e-mail | |
| Retard annoncé, demande de modification, devis accepté | téléphone | |

- Seules les réservations faites en ligne (`bookings.channel`) envoient des e-mails. Une course saisie par le chauffeur n'envoie rien.
- L'e-mail du chauffeur ne contient ni les adresses ni le nom du client. Celui du client contient son trajet et son lien de suivi privé.
- Le chauffeur peut couper ses e-mails dans Notifications. Ce réglage n'apparaît que si l'envoi est configuré.
- Envoi juste après l'action, sans la bloquer. En cas d'échec : trois essais au plus, à la prochaine action ou avec la tâche du soir, puis abandon après 24 h. Un message devenu faux (demande déjà traitée, course passée) est retiré sans partir.
- `app.email_queue` ne contient ni texte ni adresse. Elle est vidée après 30 jours à chaque envoi ; sans envoi configuré (pilote), les lignes restent.
- Le pilote n'envoie aucun e-mail : la clé Brevo y est interdite. Les notifications du téléphone y fonctionnent.
- Non vérifié : un vrai envoi par Brevo (pas de clé) et un vrai téléphone.
