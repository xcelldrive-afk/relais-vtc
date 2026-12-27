/** QR code (SVG) du lien d'un partenaire, à imprimer. Réservé au chauffeur qui détient le partenaire. */
import { requireDriverId } from "@/lib/auth";
import { getPartnerCode, partnerLink, partnerQrSvg } from "@/lib/partners";
import { siteOrigin } from "@/lib/site-origin";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  let driverId: string;
  try {
    driverId = await requireDriverId();
  } catch {
    return new Response("Connecte-toi pour télécharger ce QR code.", { status: 401, headers: { "cache-control": "no-store" } });
  }
  const p = await getPartnerCode(driverId, (await params).id);
  if (!p) return new Response("Partenaire introuvable.", { status: 404, headers: { "cache-control": "no-store" } });
  const svg = await partnerQrSvg(partnerLink(await siteOrigin(), p.slug, p.code));
  const download = new URL(req.url).searchParams.has("telecharger");
  const filename = `qr-${p.slug}-${p.code}.svg`;
  return new Response(svg, {
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "private, no-store",
      ...(download ? { "content-disposition": `attachment; filename="${filename}"` } : {}),
    },
  });
}
