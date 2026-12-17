import { currentSeoPolicy, seoSitemap } from "@/lib/seo-policy";

export default function sitemap() {
  return seoSitemap(currentSeoPolicy());
}
