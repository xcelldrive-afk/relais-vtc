import type { ExpoConfig } from "expo/config";

/** Projet Expo : à renseigner une fois créé sur expo.dev (EAS_PROJECT_ID), jamais inventé. */
const projectId = process.env.EAS_PROJECT_ID;

const pilotProfile = "pilote-isole";
const remoteBuild = process.env.EAS_BUILD === "true";
const profile = process.env.EAS_BUILD_PROFILE ?? "";
// Le profil fixe aussi la variante durant la résolution locale par EAS CLI.
const isolatedPilot = process.env.RELAIS_APP_VARIANT === pilotProfile;
const pilotOrigin = "https://relais-vtc-mobile-pilote-goloire-cab.vercel.app";
if (remoteBuild && profile === pilotProfile && !isolatedPilot) {
  throw new Error("Variante pilote isolée requise pour le profil pilote-isole.");
}
if (remoteBuild && isolatedPilot && profile !== pilotProfile) {
  throw new Error("Variante pilote isolée réservée au profil pilote-isole.");
}
if (isolatedPilot && process.env.EXPO_PUBLIC_RELAIS_URL !== pilotOrigin) {
  throw new Error("Adresse mobile du pilote à configurer et vérifier avant compilation.");
}
// Fichier EAS séparé, jamais de repli sur la configuration commerciale.
// L'association au package exact est également contrôlée par Gradle/Firebase.
const googleServicesFile = isolatedPilot
  ? process.env.RELAIS_PILOT_GOOGLE_SERVICES_JSON?.trim()
  : process.env.GOOGLE_SERVICES_JSON;
if (remoteBuild && isolatedPilot && !googleServicesFile) {
  throw new Error("Configuration Firebase du pilote isolé requise (RELAIS_PILOT_GOOGLE_SERVICES_JSON).");
}
const appId = isolatedPilot ? "fr.xcell.relaisvtc.pilote" : "fr.xcell.relaisvtc";


// Un EXPO_PUBLIC_* est lisible dans le bundle. Ne jamais embarquer un secret
// global capable de désactiver la protection du pilote pour tous.
if (process.env.EXPO_PUBLIC_VERCEL_BYPASS) {
  throw new Error("EXPO_PUBLIC_VERCEL_BYPASS interdit : utiliser un accès pilote authentifié, sans secret partagé dans l’application.");
}

// En build distant, refuser une URL absente, publique de production ou étrangère.
if (process.env.EAS_BUILD === "true" && ["pilote", "pilote-dev"].includes(process.env.EAS_BUILD_PROFILE ?? "") && process.env.EXPO_PUBLIC_RELAIS_URL !== "https://relais-vtc-mobile-pilote-goloire-cab.vercel.app") {
  throw new Error("Adresse mobile du pilote à configurer et vérifier avant compilation.");
}

// Version remise aux chauffeurs : elle ouvre le vrai site, et rien d'autre.
if (process.env.EAS_BUILD === "true" && process.env.EAS_BUILD_PROFILE === "chauffeurs" && process.env.EXPO_PUBLIC_RELAIS_URL !== "https://relais-vtc.fr") {
  throw new Error("La version chauffeurs doit ouvrir https://relais-vtc.fr.");
}

const config: ExpoConfig = {
  name: isolatedPilot ? "Relais VTC Pilote" : "Relais VTC",
  slug: "relais-vtc",
  owner: "xcell-carsandservices",
  version: "0.4.2",
  platforms: isolatedPilot ? ["android"] : ["ios", "android"],
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  backgroundColor: "#0D1215",
  ios: {
    bundleIdentifier: appId,
    supportsTablet: false,
    config: { usesNonExemptEncryption: false },
    infoPlist: { NSLocationTemporaryUsageDescriptionDictionary: { ExpoLocationFullAccuracy: "La position précise permet de classer les propositions proches ou de montrer la voiture au client pendant la course." } },
  },
  android: {
    package: appId,
    // Fichier Firebase fourni par EAS (variable de type fichier), jamais dans le dépôt. Sans lui : pas de notifications sur Android.
    ...(googleServicesFile ? { googleServicesFile } : {}),
    adaptiveIcon: { foregroundImage: "./assets/adaptive.png", backgroundColor: "#0E6B66" },
    permissions: ["android.permission.POST_NOTIFICATIONS"],
    // Position en arrière-plan : service visible avec notification, sans l'autorisation « Toujours ».
    blockedPermissions: ["android.permission.ACCESS_BACKGROUND_LOCATION"],
  },
  plugins: [
    ["expo-location", {
      locationWhenInUsePermission: "Relais VTC utilise ta position seulement si tu actives la disponibilité GPS ou le suivi pendant une course.",
      locationAlwaysAndWhenInUsePermission: false,
      locationAlwaysPermission: false,
      motionUsagePermission: false,
      isIosBackgroundLocationEnabled: true,
      isAndroidBackgroundLocationEnabled: false,
      isAndroidForegroundServiceEnabled: true,
      androidForegroundServiceIcon: "./assets/notification.png",
    }],
    ["expo-notifications", { icon: "./assets/notification.png", color: "#0E6B66", defaultChannel: "courses" }],
    // Micro : demandé seulement quand le client touche « Parler », ou le chauffeur « Dicter la course ».
    ["expo-speech-recognition", {
      microphonePermission: "Le micro sert à dire un trajet, seulement après un appui sur « Parler » ou « Dicter ».",
      speechRecognitionPermission: "La phrase dite est transcrite pour remplir le trajet.",
      androidSpeechServicePackages: ["com.google.android.googlequicksearchbox", "com.google.android.as"],
    }],
    ["expo-secure-store", { faceIDPermission: false }],
  ],
  extra: projectId ? { eas: { projectId } } : {},
};

export default config;
