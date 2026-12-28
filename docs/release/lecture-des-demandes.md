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
3. Un lieu sans confusion possible (gare ou aéroport nommé, numéro et rue) est repris sans question. Les autres sont proposés (trois au plus) : il touche ou dit « la première ». Tout reste modifiable au récapitulatif.
4. Le récapitulatif est lu et affiché. Chaque ligne se change. Seul le bouton « Voir le prix » valide, jamais la voix.

- Micro et voix sont ceux du navigateur : ni clé, ni coût. La transcription passe par Google ou Apple selon l'appareil ; c'est écrit à l'écran et dans Confidentialité.
- Appli mobile : micro et voix du téléphone à partir de la version 0.4 (`apps/driver/src/voice.ts`).
- Micro absent ou refusé (Firefox, ancienne appli) : même conversation en écrivant, avec le micro du clavier.
- Conversation sans écran ni micro : `apps/web/src/lib/voice/dialog.ts`, testée phrase par phrase.
- Essai de Mehdi sur téléphone le 28/12 : des phrases n'étaient pas comprises. Corrigé : heures en lettres, « et demie », « moins le quart », « premier janvier », deux villes à la suite, « je pars de… », texte sans majuscules, « mardi de la semaine prochaine », adresse avec sa ville, jour gardé quand l'heure vient après (`packages/shared/src/spoken.ts`).
- Phrase non comprise : elle est affichée (« J'ai entendu… ») et se corrige à la main. À la deuxième, l'appli passe aux questions une par une. Rien n'est enregistré.
- Choix du lieu (`apps/web/src/lib/voice/places.ts`, voir aussi `recherche-adresses.md`) : la recherche publique donne toujours une réponse, même fausse (« La Baule » : un hameau du Lot ; « Hôtel Oceania » : l'Hôtel-Dieu). Un résultat sans les mots dits n'est plus proposé ; « la gare » est celle proche de l'autre lieu, sinon la ville est demandée ; un nom mal entendu (« vert tout ») propose Vertou.
- Appli 0.4.1 : noms de communes attendus, trois transcriptions, pause de 2 secondes avant la fin (réglage que certains téléphones ignorent).
- Hôtels et commerces : absents de la base publique, la rue et la ville sont demandées. Google Places les trouverait (clé et facturation à régler par Mehdi).
- Corrigé aussi pour les messages collés par les chauffeurs : « 7 heures du soir » était lu 7 h du matin ; « avant 8 h » n'est plus pris pour l'heure de départ.
- Encore à vérifier sur téléphone : bruit, accents.
- Chauffeur : « Dicter la course » dans « Coller une demande ».

## Règles
- Ce qui n'est pas compris reste vide, et ce qui manque est annoncé. Lieux, date et heure sont toujours « à vérifier » : l'adresse se choisit dans la liste.
- L'heure d'un décollage ou d'une arrivée voulue n'est jamais prise pour l'heure de prise en charge.
- Un retour dans le même message est signalé, jamais mélangé à l'aller.
- Rien sur la santé, aucun prix, aucune copie du message, aucun journal du contenu.

## Limites
- Français seulement. Les tournures très libres peuvent rester en partie vides.
- « de la rue X à Nantes », sans autre arrivée, reste lu comme un trajet vers Nantes : d'où la vérification obligatoire.
- La clé Mistral du pilote est réservée aux données fictives : l'activer pour de vrais clients demande l'accord de Mehdi et une mise à jour de la page Confidentialité.
