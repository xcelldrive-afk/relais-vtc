# Appli mobile chauffeur

Première version : elle affiche l'espace Relais VTC et ajoute ce que le web ne sait pas faire, **garder la position pendant la course quand Waze ou Google Maps est à l'écran**.

## Fonctionnement
- Le chauffeur active « Partager ma position au client » sur l'écran de conduite. Rien ne part sans cette action.
- La page demande un jeton limité à cette course (12 h au plus) et le remet à l'appli, qui envoie la position toutes les 10 secondes.
- Autorisation « pendant l'utilisation » seulement. Le système signale le partage : indicateur bleu sur iPhone, notification sur Android.
- Arrêt automatique : course finie ou confiée à un autre, jeton expiré, déconnexion, bouton.

## Compiler
Il faut une version compilée : Expo Go ne permet pas la position en arrière-plan sur iPhone.
1. Créer un projet « relais-vtc » sur expo.dev et y relier le dépôt GitHub (dossier `apps/driver`).
2. Définir `EAS_PROJECT_ID` dans l'environnement du projet Expo et du poste.
3. Android : `eas build --profile pilote --platform android` donne un fichier APK à installer.
4. iPhone : compte Apple Developer payant nécessaire.

`EXPO_PUBLIC_RELAIS_URL` fixe l'adresse du site (déjà dans `eas.json`). Le site pilote est protégé par Vercel : sans domaine de test ouvert,
l'envoi de position sera refusé. Pour un essai interne seulement, définir `EXPO_PUBLIC_VERCEL_BYPASS` dans l'environnement EAS. Cette valeur est
lisible dans l'appli compilée : la révoquer après l'essai et ne jamais l'utiliser pour une version publique.

## Pas encore là
- Notifications natives (clés Apple et Google nécessaires). En attendant, elles marchent depuis le site dans le navigateur.
- Écrans natifs et encaissement sans contact.
- Essai sur de vrais téléphones.

## Vérifier
```sh
pnpm --filter @relais/driver typecheck && pnpm --filter @relais/driver test
cd apps/driver && EXPO_PUBLIC_RELAIS_URL=https://exemple.test npx expo export --platform all
```
