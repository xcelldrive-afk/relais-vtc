import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import { assertDriverPilotConfig } from "./src/lib/pilot-config";

assertDriverPilotConfig(process.env);

const nextConfig: NextConfig = {
  transpilePackages: ["@relais/shared"],
  poweredByHeader: false,
  // Lue par la recherche d'adresse : le fichier doit suivre la fonction en ligne.
  outputFileTracingIncludes: { "/api/adresses": ["./src/lib/addresses/lieux.txt.br"] },
  // Photos du véhicule : réduites dans le navigateur, 4 Mo au plus (Vercel refuse au-delà de 4,5 Mo).
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};

export default withSentryConfig(nextConfig, {
  org: "xcell-carsservices",
  project: "relais-vtc-web",
  sentryUrl: "https://de.sentry.io/",
  silent: !process.env.CI,
  // Les cartes de code (source maps) ne sont envoyées que si SENTRY_AUTH_TOKEN est défini sur Vercel.
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  telemetry: false,
});
