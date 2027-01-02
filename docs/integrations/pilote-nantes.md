# Relais VTC — intégrations du pilote Nantes

## À configurer pour la préproduction

| Service | Usage actuel | Configuration et comportement sans clé |
| --- | --- | --- |
| [Google Routes](https://developers.google.com/maps/documentation/routes/get-api-key) | Distance routière et durée avec trafic, à l’heure de départ pour les demandes datées. | `GOOGLE_ROUTES_API_KEY` dédiée, côté serveur, limitée à Routes API. `GOOGLE_MAPS_API_KEY` reste compatible si déjà configurée. Sans clé, échec ou réponse incohérente : estimation signalée ; aucune clé dans le navigateur. |
| [API Anthropic](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/typescript) | Lit le texte ou la capture collée par un chauffeur authentifié. Renvoie un brouillon ; ne crée ni course ni tarif. | `ANTHROPIC_API_KEY` côté serveur, idéalement une clé dédiée au pilote. `ANTHROPIC_INTAKE_MODEL` facultatif, Haiku 5.5 par défaut. Sans clé : saisie manuelle. |
| [Transcription Mistral](https://docs.mistral.ai/studio/audio/speech-to-text/transcribe-files) | Transcrit les vocaux avant analyse du texte par Anthropic. | `MISTRAL_API_KEY` côté serveur. Facultatif si le pilote se limite au texte et aux captures. |
| Géoplateforme IGN | Recherche d’adresses et de points d’intérêt en France. | Intégrée avec délai maximal et sans cache des recherches. Aucun abonnement Google Places supplémentaire pour le pilote. |
| Neon et Neon Auth | Données, comptes chauffeur et accès privés ; stockage de photos et pièces si configuré. | Prendre une branche de préproduction avec données fictives, jamais la base des clients. Voir `.env.example`. |
| Brevo | Notifications transactionnelles utilisées par le code existant. | `BREVO_API_KEY` et expéditeur vérifié `NOTIFY_FROM_EMAIL`. Sans clé, notifications dans l’application. Aucun envoi réel pour cette livraison. |

- Créer ou réutiliser les clés de l’organisation dans les consoles des fournisseurs, puis les enregistrer dans les variables **sensibles** de l’environnement Preview Vercel autorisé ou dans `apps/web/.env.local` ignoré par Git. Ne pas les mettre dans une variable `NEXT_PUBLIC_\*`, un ticket, ou le chat.
- Contrôler les restrictions de clés et fixer des quotas et alertes de dépenses côté fournisseurs. Les limites de l’app sont par instance ; elles ne remplacent pas un quota global en production.
- Le texte, les captures et les vocaux de démonstration doivent être fictifs. L’interface indique les prestataires sollicités. Avant d’ouvrir les imports à des messages clients, vérifier l’information de confidentialité, les engagements de traitement et la conservation des données pour les comptes utilisés.
- Lancer `pnpm --filter @relais/web integrations:check`. Ajouter `--strict` pour faire échouer le contrôle si Google Routes ou Anthropic ne sont pas configurés. Le script ne montre aucune valeur et ne contacte aucun service. Présence d’une variable ≠ clé active.
- Suivi de vol, dispatch GPS, Google Agenda OAuth et Stripe Connect seront des lots séparés. Pas d’activation de paiement réel, d’abonnement ni de déploiement automatique pour le lot de revue.

## Recette différée à la demande de Mehdi
Vérifier en Preview, sur un trajet public fictif Nantes Atlantique–Gare de Nantes, le calcul avec l’heure de prise en charge et le repli sans clé. Vérifier l’analyse d’un texte fictif, puis les captures et vocaux si activés, sans créer de course réelle. Mesurer la latence et les coûts avec des jeux synthétiques avant l’ouverture.
