# Appli mobile Relais VTC

Une seule appli, trois entrées au premier lancement :
- **Réserver une course** : ouvre la réservation du site (`/reserver`), sans compte obligatoire hors pilote ;
- **Je suis chauffeur** : ouvre l'espace chauffeur (`/espace`) ;
- **Administration** : ouvre `/admin`. Le site vérifie le rôle administrateur sur chaque page et chaque action ; tout autre compte voit « introuvable ».

Le choix est retenu sur le téléphone. « Changer d'espace » (menu chauffeur, espace passager) y revient et arrête tout partage de position. Une notification de course ouvre toujours l'espace chauffeur.

L'appli affiche le site et ajoute ce que le web ne sait pas faire, **garder la position pendant la course quand Waze ou Google Maps est à l'écran**.

## Fonctionnement
- Le chauffeur active « Partager ma position au client » sur l'écran de conduite. Rien ne part sans cette action.
- La page demande un jeton limité à cette course (12 h au plus) et le remet à l'appli, qui envoie la position toutes les 10 secondes.
- Autorisation « pendant l'utilisation » seulement. Le système signale le partage : indicateur bleu sur iPhone, notification sur Android.
- Arrêt automatique : course finie ou confiée à un autre, jeton expiré, déconnexion, bouton.

## Micro (version 0.4)
- « Parler » (client) et « Dicter la course » (chauffeur) : la page demande l'écoute, le téléphone transcrit (service vocal de Google ou d'Apple) et rend le texte à la page. L'appli ne garde ni son ni texte.
- L'autorisation du micro n'est demandée qu'à ce moment. Refusée : la page propose d'écrire.
- Les questions sont lues par la voix du téléphone (`expo-speech`), l'écoute passe par `expo-speech-recognition` (licence MIT).
- Avec une version plus ancienne, la page propose seulement d'écrire.

## Notifications de course
- Le chauffeur appuie sur « Activer les notifications » (page Notifications). Rien n'est demandé avant.
- L'appli donne son jeton Expo à la page ; le serveur le rattache au chauffeur connecté (migration 0082). La déconnexion depuis l'espace le retire.
- Toucher une notification ouvre l'offre. Écran verrouillé : date et montant, jamais l'adresse ni le client.
- Les messages passent par Expo, puis Apple ou Google : prestataires à ajouter au registre des traitements.

Clés à préparer, sans jamais les mettre dans le dépôt :
1. Android : projet Firebase avec l'appli `fr.xcell.relaisvtc`. Ajouter `google-services.json` dans EAS (variable de type fichier `GOOGLE_SERVICES_JSON`) et la clé de service FCM V1 dans les identifiants du projet Expo.
2. iPhone : clé de notifications créée par `eas credentials` avec le compte Apple Developer.
3. Facultatif : `EXPO_ACCESS_TOKEN` côté Vercel si « Enhanced security » est activé chez Expo.

## Compiler
Il faut une version compilée : Expo Go ne permet pas la position en arrière-plan sur iPhone.
1. Créer un projet « relais-vtc » sur expo.dev et y relier le dépôt GitHub (dossier `apps/driver`).
2. Définir `EAS_PROJECT_ID` dans l'environnement du projet Expo et du poste.
3. Android : `eas build --profile pilote --platform android` donne un fichier APK à installer.
4. iPhone : compte Apple Developer payant nécessaire.

`EXPO_PUBLIC_RELAIS_URL` fixe l'adresse du site ; la renseigner côté EAS preview/development seulement lorsque l’hôte mobile `https://relais-vtc-mobile-pilote-goloire-cab.vercel.app` a été assigné et testé. Le site pilote est protégé par Vercel : l’accès mobile doit être configuré et testé séparément avant distribution de l’APK. Le partage GPS natif doit être autorisé par le serveur avec le jeton limité à la course.
Ne jamais intégrer de secret global Vercel dans `EXPO_PUBLIC_*` : la compilation refuse explicitement `EXPO_PUBLIC_VERCEL_BYPASS`.
Le profil `pilote` utilise uniquement l’environnement EAS `preview` et `pilote-dev` l’environnement `development`. Ne pas publier sur les stores ni utiliser les secrets de production.


## Recette Android sans remplacer la version de travail (profil pilote-isole)

L'APK 0.4.2 du profil `pilote` historique partage l'identifiant `fr.xcell.relaisvtc` avec la version commerciale : ne l'installer que sur un appareil dédié. Le nouveau profil facultatif `pilote-isole` prépare une seconde application Android nommée **Relais VTC Pilote**, package `fr.xcell.relaisvtc.pilote`. Elle ouvre exclusivement l'hôte mobile du pilote, pas relais-vtc.fr. Le profil `chauffeurs` et les anciens profils restent inchangés.

Avant toute compilation :
1. Dans Firebase, enregistrer une application Android distincte portant exactement `fr.xcell.relaisvtc.pilote` dans le projet de recette autorisé. Télécharger son fichier de configuration ; ne pas réutiliser le fichier de l'application commerciale.
2. Dans EAS (environnement preview), enregistrer ce fichier sous `RELAIS_PILOT_GOOGLE_SERVICES_JSON` (type fichier, secret, jamais dans Git). Vérifier les identifiants FCM v1 et les identifiants de signature propres à ce package via EAS ; ne pas modifier ceux de la version commerciale.
3. Vérifier le quota gratuit EAS et l'association au projet Expo existant. Ne pas acheter de build ni créer d'abonnement. Puis seulement lancer `eas build --profile pilote-isole --platform android`. Ce profil interne n'est pas destiné aux stores. Le build distant refuse une identité ambiguë, une URL erronée ou un fichier Firebase dédié absent ; Google Services Gradle contrôle ensuite le package correspondant dans le fichier.
4. Sur un Android de recette, vérifier que les deux icônes coexistent et que la version commerciale n'a pas été modifiée. Dans le pilote, tester la connexion avec un compte de test, l'origine du site, le consentement volontaire GPS, l'autorisation notifications, une position de moins d'une minute et l'arrêt. Tester la réception sur écran verrouillé, puis l'ouverture de l'offre, dans un créneau convenu avec les chauffeurs volontaires. Aucune course ni aucun encaissement réel.

Documentation : [variantes Expo](https://docs.expo.dev/build-reference/variants/), [fichier Google Services et correspondance des packages](https://firebase.google.com/docs/android/google-services-plugin-and-file).
**La configuration du profil seule ne crée ni APK, ni identifiants Firebase, ni preuve de sonnerie.** Avant distribution : contrôle du fichier APK signé, de son package et de son URL, puis installation sur téléphone réel.

## Remettre une version aux chauffeurs
Le profil `chauffeurs` compile un APK qui ouvre `https://relais-vtc.fr` ; `app.config.ts` refuse toute autre adresse.
1. Augmenter `version` dans `app.config.ts` et `package.json`, puis lancer la compilation Expo avec le profil `chauffeurs`.
2. Reporter l'adresse du fichier Expo dans `apps/web/src/lib/driver-app-release.json` (`source`), puis pousser sur une branche `appli/…`.
3. Le travail GitHub « Appli chauffeurs » contrôle le fichier (nom, version, signature, adresse du site, pas de position permanente) et prépare une version en brouillon.
4. Reporter l'empreinte et la taille dans `apps/web/src/lib/driver-app-release.json`. Après accord de Mehdi : publier la version GitHub, puis mettre le site en ligne. Dans cet ordre, sinon le lien est cassé.

## Pas encore là
- Notifications : le code est prêt, les clés manquent (voir ci-dessous).
- Écrans natifs et encaissement sans contact.
- Essai sur de vrais téléphones (0.4.1 publiée le 29/12/2026 à la demande de Mehdi, sans cet essai).

## Vérifier
```sh
pnpm --filter @relais/driver typecheck && pnpm --filter @relais/driver test
cd apps/driver && EXPO_PUBLIC_RELAIS_URL=https://exemple.test npx expo export --platform all
```
