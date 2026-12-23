/** QR code (SVG) de la page de réservation du chauffeur connecté, à télécharger. */
import { requireDriverId } from "@/lib/auth";
import { getProfile } from "@/lib/drivers/profile";
import { businessCard } from "@/lib/drivers/business-card";
import { partnerQrSvg } from "@/lib/partners";
import { siteOrigin } from "@/lib/site-origin";
import { isDriverPilot } from "@/lib/pilot-config";
import { getPilotBookingPage } from "@/lib/drivers/pilot-booking-page";

export const dynamic = "force-dynamic";

export async function GET() {
  let driverId: string;
  try {
    driverId = await requireDriverId();
  } catch {
    return new Response("Connecte-toi pour télécharger ce QR code.", { status: 401, headers: { "cache-control": "no-store" } });
  }
  const p = await getProfile(driverId);
  if (!p) return new Response("Fiche introuvable.", { status: 404, headers: { "cache-control": "no-store" } });
  if (isDriverPilot(process.env) && (await getPilotBookingPage(driverId)).kind !== "ready") {
    return new Response("Ta page de réservation de test n’est pas encore accessible.", { status: 409, headers: { "cache-control": "no-store" } });
  }
  const card = businessCard(p, await siteOrigin());
  return new Response(await partnerQrSvg(card.qrUrl), {
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "private, no-store",
      "content-disposition": `attachment; filename="qr-${p.slug}.svg"`,
    },
  });
}
