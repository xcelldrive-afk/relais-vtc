import type { MetadataRoute } from "next";

/** Appli chauffeur installable : ouvre directement son espace. Servie par une route pour que les pages clients puissent proposer la leur (lib/seo). */
export default function driverManifest(): MetadataRoute.Manifest {
  return {
    name: "Relais VTC",
    short_name: "Relais VTC",
    description: "Ton espace de chauffeur VTC : courses, agenda, clients et partage entre collègues.",
    lang: "fr",
    start_url: "/espace",
    scope: "/",
    display: "standalone",
    background_color: "#F4F3EF",
    theme_color: "#F4F3EF",
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png" },
      { src: "/icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Nouvelle course", url: "/espace/courses/nouvelle" },
      { name: "Mon agenda", url: "/espace/agenda" },
      { name: "Courses proposées", url: "/espace/propositions" },
    ],
  };
}
