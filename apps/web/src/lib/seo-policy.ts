import type { Metadata, MetadataRoute } from "next";

const PUBLIC_PATHS = ["/", "/simulateur"] as const;
type PublicPath = (typeof PUBLIC_PATHS)[number];
type LaunchEnv = { nodeEnv?: string; vercelEnv?: string; allowIndexing?: string; siteUrl?: string };
type SEOConfig = { indexable: false } | { indexable: true; origin: string };

export const noIndex = { index: false, follow: false } as const;

export function publicSeoPolicy(env: LaunchEnv): SEOConfig {
  if (
    env.nodeEnv !== "production" ||
    (env.vercelEnv && env.vercelEnv !== "production") ||
    env.allowIndexing !== "true" ||
    !env.siteUrl
  ) return { indexable: false };
  try {
    const url = new URL(env.siteUrl.trim());
    const hostname = url.hostname.replace(/\.$/, "");
    const publicHost = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]+$/i.test(hostname)
      && !/(?:^|\.)(?:localhost|local|internal|test|invalid|vercel\.app)$/i.test(hostname);
    if (url.protocol !== "https:" || !publicHost || url.port || url.username || url.password ||
        url.pathname !== "/" || url.hash || url.search) return { indexable: false };
    return { indexable: true, origin: url.origin };
  } catch {
    return { indexable: false };
  }
}

export function currentSeoPolicy(): SEOConfig {
  return publicSeoPolicy({
    nodeEnv: process.env.NODE_ENV,
    vercelEnv: process.env.VERCEL_ENV,
    allowIndexing: process.env.RELAIS_ALLOW_INDEXING,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  });
}

export function publicPageMetadata(config: SEOConfig, path: PublicPath): Metadata {
  if (!config.indexable) return { robots: noIndex };
  return {
    alternates: { canonical: new URL(path, config.origin).href },
    robots: { index: true, follow: true },
  };
}

export function seoSitemap(config: SEOConfig): MetadataRoute.Sitemap {
  return config.indexable ? PUBLIC_PATHS.map((path) => ({ url: new URL(path, config.origin).href })) : [];
}

export function seoRobots(config: SEOConfig): MetadataRoute.Robots {
  // Crawl access lets search engines see noindex. Private content is protected by access control, not robots.txt.
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(config.indexable ? { sitemap: new URL("/sitemap.xml", config.origin).href } : {}),
  };
}

export function seoHeaders(config: SEOConfig) {
  const sources = config.indexable
    ? ["/api/:path*", "/devis/:path*", "/espace/:path*", "/admin/:path*", "/connexion/:path*",
       "/inscription/:path*", "/bienvenue/:path*", "/:slug/merci"]
    : ["/:path*"];
  const headers = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
  const rules = sources.map((source) => ({ source, headers }));
  if (!config.indexable) return rules;
  const host = new URL(config.origin).hostname.replaceAll(".", "\\.");
  return [
    ...rules,
    {
      source: "/:path*",
      missing: [{ type: "host" as const, value: host }],
      headers,
    },
  ];
}
