import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import { currentSeoPolicy, seoHeaders } from "./src/lib/seo-policy";

const nextConfig: NextConfig = {
  transpilePackages: ["@relais/shared"],
  poweredByHeader: false,
  async headers() {
    return seoHeaders(currentSeoPolicy());
  },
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
