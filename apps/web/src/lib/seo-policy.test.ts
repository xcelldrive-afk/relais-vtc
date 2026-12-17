import { describe, expect, it } from "vitest";
import { publicSeoPolicy, publicPageMetadata, seoRobots, seoSitemap, seoHeaders } from "./seo-policy";

const production = {
  nodeEnv: "production",
  vercelEnv: "production",
  allowIndexing: "true",
  siteUrl: "https://relais.example.com/",
};

describe("indexation publique", () => {
  it("ferme la préproduction, le développement et les lancements non autorisés", () => {
    for (const value of [
      { ...production, vercelEnv: "preview" },
      { ...production, vercelEnv: "development" },
      { ...production, nodeEnv: "development" },
      { ...production, allowIndexing: undefined },
    ]) {
      const policy = publicSeoPolicy(value);
      expect(policy.indexable).toBe(false);
      expect(seoSitemap(policy)).toEqual([]);
      expect(seoRobots(policy)).not.toHaveProperty("sitemap");
      expect(seoHeaders(policy)[0]?.source).toBe("/:path*");
      expect(publicPageMetadata(policy, "/").robots).toEqual({ index: false, follow: false });
    }
  });

  it("refuse un domaine manquant, non HTTPS, de preview, ou une URL qui n’est pas une origine", () => {
    for (const siteUrl of [undefined, "http://relais.example.com", "https://staging.vercel.app",
      "https://localhost", "https://relais.example.com/page", "https://me:pass@relais.example.com/",
      "https://relais.example.com/?src=x", "https://relais.example.com/#intro", "https://relais.example.com:8443"]) {
      expect(publicSeoPolicy({ ...production, siteUrl }).indexable).toBe(false);
    }
  });

  it("publie seulement les canoniques de la liste publique en production", () => {
    const policy = publicSeoPolicy(production);
    expect(publicPageMetadata(policy, "/").alternates).toEqual({ canonical: "https://relais.example.com/" });
    expect(publicPageMetadata(policy, "/simulateur").robots).toEqual({ index: true, follow: true });
    expect(seoSitemap(policy)).toEqual([{ url: "https://relais.example.com/" }, { url: "https://relais.example.com/simulateur" }]);
    expect(seoRobots(policy).sitemap).toBe("https://relais.example.com/sitemap.xml");
  });

  it("émet un en-tête d’exclusion pour les documents et liens sensibles sans bloquer leur lecture par les robots", () => {
    const policy = publicSeoPolicy(production);
    expect(seoHeaders(policy).map((rule) => rule.source)).toEqual(
      expect.arrayContaining(["/api/:path*", "/devis/:path*", "/espace/:path*", "/admin/:path*", "/:slug/merci"]),
    );
    expect(seoHeaders(policy).every((rule) => rule.headers[0]?.value.includes("noindex"))).toBe(true);
    expect(seoRobots(policy).rules).toEqual({ userAgent: "*", allow: "/" });
    expect(seoHeaders(policy)).toContainEqual({
      source: "/:path*",
      missing: [{ type: "host", value: "relais\\.example\\.com" }],
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    });
  });
});
