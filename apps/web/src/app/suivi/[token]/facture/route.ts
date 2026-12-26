/** Facture de la course en PDF, pour le client qui a le lien de suivi. */
import { headers } from "next/headers";
import { buildDocumentPdf } from "@/lib/documents/pdf";
import { pdfResponse } from "@/lib/documents/response";
import { getClientInvoice } from "@/lib/documents/ride-invoice";
import { allowPublicDocument, clientKey } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!allowPublicDocument(clientKey(await headers()))) return new Response("Trop de téléchargements en peu de temps. Réessayez dans quelques minutes.", { status: 429, headers: { "cache-control": "no-store" } });
  const found = await getClientInvoice((await params).token);
  if (!found) return new Response("Facture introuvable.", { status: 404, headers: { "cache-control": "no-store" } });
  return pdfResponse(await buildDocumentPdf(found.data, found.head), found.data.number);
}
