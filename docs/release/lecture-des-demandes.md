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
- **Client** : « Écrire ou dicter mon trajet » sur `/reserver`. Le texte est lu sur son appareil ; seules les adresses sont ensuite recherchées. La dictée passe par le micro du clavier.

## Règles
- Ce qui n'est pas compris reste vide, et ce qui manque est annoncé. Lieux, date et heure sont toujours « à vérifier » : l'adresse se choisit dans la liste.
- L'heure d'un décollage ou d'une arrivée voulue n'est jamais prise pour l'heure de prise en charge.
- Un retour dans le même message est signalé, jamais mélangé à l'aller.
- Rien sur la santé, aucun prix, aucune copie du message, aucun journal du contenu.

## Limites
- Français seulement. Les tournures très libres peuvent rester en partie vides.
- « 3 rue X à Nantes » peut être lu comme un trajet de cette rue vers Nantes : d'où la vérification obligatoire.
- La clé Mistral du pilote est réservée aux données fictives : l'activer pour de vrais clients demande l'accord de Mehdi et une mise à jour de la page Confidentialité.
