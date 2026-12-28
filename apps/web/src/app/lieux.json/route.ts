import { searchItems } from "@/lib/region-content";

/** Index de la recherche de l'accueil : chargé seulement quand le visiteur s'en sert. */
export const dynamic = "force-static";
export const GET = () => Response.json(searchItems(), { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400", "X-Robots-Tag": "noindex" } });
