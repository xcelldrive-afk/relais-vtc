/** PDF d'un devis, d'une facture ou d'un avoir libre, brouillon compris. Lecture limitée au chauffeur par la base. */
import { requireDriverId } from "@/lib/auth";
import { getCurrentSeller, getFreeDocument } from "@/lib/documents/free";
import { buildFreePdf } from "@/lib/documents/pdf";
import { pdfResponse } from "@/lib/documents/response";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  let driverId: string;
  try {
    driverId = await requireDriverId();
  } catch {
    return new Response("Connecte-toi pour télécharger ce document.", { status: 401, headers: { "cache-control": "no-store" } });
  }
  const { id } = await params;
  const [found, current] = await Promise.all([getFreeDocument(driverId, id), getCurrentSeller(driverId)]);
  if (!found || !current) return new Response("Document introuvable.", { status: 404, headers: { "cache-control": "no-store" } });
  return pdfResponse(await buildFreePdf(found.doc, found.doc.seller ?? current.seller, current.logo), found.doc.number ?? "brouillon");
}
