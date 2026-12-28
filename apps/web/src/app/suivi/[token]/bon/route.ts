/** Bon de commande en PDF, pour le client qui a le lien de suivi. */
import { headers } from "next/headers";
import { buildOrderFormPdf, getPublicOrderForm } from "@/lib/documents/order-form";
import { pdfResponse } from "@/lib/documents/response";
import { allowPublicDocument, clientKey } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!allowPublicDocument(clientKey(await headers()))) return new Response("Trop de téléchargements en peu de temps. Réessayez dans quelques minutes.", { status: 429, headers: { "cache-control": "no-store" } });
  const form = await getPublicOrderForm((await params).token);
  if (!form) return new Response("Bon de commande introuvable.", { status: 404, headers: { "cache-control": "no-store" } });
  return pdfResponse(await buildOrderFormPdf(form), `Bon-de-commande-${form.reference}`);
}
