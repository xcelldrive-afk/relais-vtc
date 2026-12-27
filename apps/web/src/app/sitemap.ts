import type { MetadataRoute } from "next";
import { getDirectory } from "@/lib/directory";
import { publicOrigin, sitemapEntries } from "@/lib/seo";

// Lu à chaque demande : l'annuaire suit les validations et les retraits sans attendre.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return sitemapEntries(publicOrigin(), await getDirectory());
}
