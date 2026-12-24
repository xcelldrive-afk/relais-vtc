import type { ExpoConfig } from "expo/config";

/** Projet Expo : à renseigner une fois créé sur expo.dev (EAS_PROJECT_ID), jamais inventé. */
const projectId = process.env.EAS_PROJECT_ID;

const config: ExpoConfig = {
  name: "Relais VTC",
  slug: "relais-vtc",
  version: "0.1.0",
  platforms: ["ios", "android"],
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  backgroundColor: "#0D1215",
  ios: {
    bundleIdentifier: "fr.xcell.relaisvtc",
    supportsTablet: false,
    config: { usesNonExemptEncryption: false },
    infoPlist: { NSLocationTemporaryUsageDescriptionDictionary: { ExpoLocationFullAccuracy: "La position précise permet au client de voir la voiture arriver au bon endroit." } },
  },
  android: {
    package: "fr.xcell.relaisvtc",
    adaptiveIcon: { foregroundImage: "./assets/adaptive.png", backgroundColor: "#0E6B66" },
    permissions: ["android.permission.POST_NOTIFICATIONS"],
    // Position en arrière-plan : service visible avec notification, sans l'autorisation « Toujours ».
    blockedPermissions: ["android.permission.ACCESS_BACKGROUND_LOCATION"],
  },
  plugins: [
    ["expo-location", {
      locationWhenInUsePermission: "Relais VTC montre ta position au client pendant la course, seulement si tu l'actives.",
      locationAlwaysAndWhenInUsePermission: false,
      locationAlwaysPermission: false,
      motionUsagePermission: false,
      isIosBackgroundLocationEnabled: true,
      isAndroidBackgroundLocationEnabled: false,
      isAndroidForegroundServiceEnabled: true,
      androidForegroundServiceIcon: "./assets/notification.png",
    }],
    ["expo-secure-store", { faceIDPermission: false }],
  ],
  extra: projectId ? { eas: { projectId } } : {},
};

export default config;
