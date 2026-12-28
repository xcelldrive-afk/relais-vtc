/** Bon de commande en PDF, pour le chauffeur de la course. La base décide qui peut le lire. */
import { requireDriverId } from "@/lib/auth";
import { buildOrderFormPdf, getMyOrderForm } from "@/lib/documents/order-form";
import { pdfResponse } from "@/lib/documents/response";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  let driverId: string;
  try {
    driverId = await requireDriverId();
  } catch {
    return new Response("Connecte-toi pour télécharger ce bon.", { status: 401, headers: { "cache-control": "no-store" } });
  }
  const form = await getMyOrderForm(driverId, (await params).id);
  if (!form) return new Response("Bon introuvable.", { status: 404, headers: { "cache-control": "no-store" } });
  return pdfResponse(await buildOrderFormPdf(form), `Bon-de-commande-${form.reference}`);
}
