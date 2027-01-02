import { countVisit, readVisit } from "@/lib/acquisition";
import { clientKey, createLimiter } from "@/lib/rate-limit";

const allow = createLimiter({ max: 20, windowMs: 10 * 60 * 1000 });
const done = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

/** Ajoute une arrivée au compteur du jour. L'adresse du visiteur sert seulement à limiter les envois en boucle, en mémoire : elle n'est ni écrite ni journalisée. */
export async function POST(req: Request): Promise<Response> {
  if (req.headers.get("sec-fetch-site") !== "same-origin" || /bot|crawl|spider|headless|lighthouse/i.test(req.headers.get("user-agent") ?? "")) return done();
  if (!allow(clientKey(req.headers))) return done();
  const text = await req.text().catch(() => "");
  if (!text || text.length > 300) return done();
  try {
    const raw = JSON.parse(text) as { source?: unknown; page?: unknown }, v = readVisit(raw?.source, raw?.page);
    if (v) await countVisit(v);
  } catch { console.error("[acquisition] arrivée non comptée"); }
  return done();
}
