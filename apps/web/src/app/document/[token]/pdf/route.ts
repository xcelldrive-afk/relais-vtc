/** PDF du document que le client a reçu par lien privé. */
import { headers } from "next/headers";
import { getPublicFreeDocument } from "@/lib/documents/free";
import { buildFreePdf } from "@/lib/documents/pdf";
import { pdfResponse } from "@/lib/documents/response";
import { allowPublicDocument, clientKey } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!allowPublicDocument(clientKey(await headers()))) return new Response("Trop de téléchargements en peu de temps. Réessayez dans quelques minutes.", { status: 429, headers: { "cache-control": "no-store" } });
  const found = await getPublicFreeDocument((await params).token);
  if (!found?.doc.seller) return new Response("Document introuvable.", { status: 404, headers: { "cache-control": "no-store" } });
  return pdfResponse(await buildFreePdf(found.doc, found.doc.seller, found.logo), found.doc.number!);
}
