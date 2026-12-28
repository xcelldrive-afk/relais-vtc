# Lecture automatique des demandes

## Trois lecteurs, dans cet ordre
| Lecteur | Quand | Lit |
|---|---|---|
| Anthropic | `ANTHROPIC_API_KEY` présente | texte, captures, vocaux (transcrits par Mistral) |
| Mistral | pilote seulement, clé + `RELAIS_PILOT_MISTRAL_INTAKE=1` | texte, vocaux |
| Lecteur intégré | sinon, ou si l'IA ne répond pas | texte en français |

Le lecteur intégré (`packages/shared/src/intake-local.ts`) ne contacte aucun service. Il relève date, heure, départ, arrivée, passagers, bagages, sièges, animal, pancarte, vol, train, nom et téléphone.

## Où il sert
- **Chauffeur** : « Coller une demande » dans une nouvelle course.
- **Client** : « Réservez en parlant » sur `/reserver` (voir plus bas). Le texte est lu sur son appareil ; seules les adresses sont ensuite recherchées.

## Réservation à la voix
1. Le client dit son trajet en une phrase, ou l'écrit.
2. L'appli pose une question à la fois sur ce qui manque : départ, arrivée, jour et heure, passagers. À la voix, la question est lue puis le micro se rouvre.
3. Chaque adresse trouvée est proposée (trois au plus) : il la touche ou dit « la première ».
4. Le récapitulatif est lu et affiché. Chaque ligne se change. Seul le bouton « Voir le prix » valide, jamais la voix.

- Micro et voix sont ceux du navigateur : ni clé, ni coût. La transcription passe par Google ou Apple selon l'appareil ; c'est écrit à l'écran et dans Confidentialité.
- Appli mobile : micro et voix du téléphone à partir de la version 0.4 (`apps/driver/src/voice.ts`).
- Micro absent ou refusé (Firefox, ancienne appli) : même conversation en écrivant, avec le micro du clavier.
- Conversation sans écran ni micro : `apps/web/src/lib/voice/dialog.ts`, testée phrase par phrase.
- Pas encore vérifié : vrai téléphone, bruit, accents.
- Chauffeur : « Dicter la course » dans « Coller une demande ».

## Règles
- Ce qui n'est pas compris reste vide, et ce qui manque est annoncé. Lieux, date et heure sont toujours « à vérifier » : l'adresse se choisit dans la liste.
- L'heure d'un décollage ou d'une arrivée voulue n'est jamais prise pour l'heure de prise en charge.
- Un retour dans le même message est signalé, jamais mélangé à l'aller.
- Rien sur la santé, aucun prix, aucune copie du message, aucun journal du contenu.

## Limites
- Français seulement. Les tournures très libres peuvent rester en partie vides.
- « 3 rue X à Nantes » peut être lu comme un trajet de cette rue vers Nantes : d'où la vérification obligatoire.
- La clé Mistral du pilote est réservée aux données fictives : l'activer pour de vrais clients demande l'accord de Mehdi et une mise à jour de la page Confidentialité.
