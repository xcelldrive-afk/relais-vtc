/**
 * Flux iCalendar d'un chauffeur (lien privé d'abonnement). Le jeton est le seul secret : jamais journalisé,
 * réponse identique pour un jeton mal formé, inconnu ou révoqué.
 */
import { getFeedRides } from "@/lib/calendar/feed";
import { buildIcs } from "@/lib/calendar/ics";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rides = await getFeedRides(token.replace(/\.ics$/, ""));
  if (!rides) return new Response("Lien d'agenda introuvable ou désactivé.", { status: 404, headers: { "cache-control": "no-store" } });
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
  return new Response(buildIcs(rides, { now: new Date(), siteUrl }), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'inline; filename="relais-vtc.ics"',
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex",
    },
  });
}
