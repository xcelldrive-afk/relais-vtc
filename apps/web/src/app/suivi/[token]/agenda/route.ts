/** La course du client pour son agenda (iPhone, Outlook…), avec le lien de suivi. */
import { headers } from "next/headers";
import { allowPublicDocument, clientKey } from "@/lib/rate-limit";
import { clientIcs, getClientEvent } from "@/lib/rides/client-extras";
import { siteOrigin } from "@/lib/site-origin";
import { trackingUrl } from "@/lib/tracking";

export const dynamic = "force-dynamic";
const no = (text: string, status: number) => new Response(text, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!allowPublicDocument(clientKey(await headers()))) return no("Trop de demandes en peu de temps. Réessayez dans quelques minutes.", 429);
  const { token } = await params;
  const event = await getClientEvent(token);
  if (!event) return no("Cette course ne peut pas être ajoutée à un agenda.", 404);
  return new Response(clientIcs(event, trackingUrl(await siteOrigin(), token), new Date()), {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="course-${event.reference}.ics"`, "cache-control": "private, no-store", "x-robots-tag": "noindex", "referrer-policy": "no-referrer" },
  });
}
