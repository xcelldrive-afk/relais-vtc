import { requireDriverId } from "@/lib/auth";
import { parseMonth } from "@/lib/documents/list";
import { buildReceiptsPdf, listReceipts } from "@/lib/drivers/receipts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const headers = { "cache-control": "private, no-store", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" };
const message = (status: number, text: string) => new Response(text, { status, headers: { ...headers, "content-type": "text/plain; charset=utf-8" } });
const CHUNK = 256 * 1024;

/** Les tickets du mois en un PDF. Envoyé par morceaux : un mois chargé dépasse la taille d'une réponse simple chez l'hébergeur. */
export async function GET(req: Request): Promise<Response> {
  const driverId = await requireDriverId().catch(() => null);
  if (!driverId) return message(401, "Connecte-toi à ton espace chauffeur.");
  const month = parseMonth(new URL(req.url).searchParams.get("mois") ?? undefined);
  let bytes: Uint8Array;
  try {
    const receipts = await listReceipts(driverId, month);
    if (receipts.length === 0) return message(404, "Aucun ticket ce mois-ci.");
    bytes = await buildReceiptsPdf(month, receipts);
  } catch (e) {
    console.error("[tickets] pdf", (e as { code?: string }).code ?? (e as Error).name);
    return message(503, "Tickets momentanément indisponibles. Réessaie plus tard.");
  }
  let at = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      if (at >= bytes.length) return c.close();
      c.enqueue(bytes.subarray(at, at + CHUNK));
      at += CHUNK;
    },
  });
  return new Response(body, { headers: { ...headers, "content-type": "application/pdf", "content-disposition": `attachment; filename="relais-vtc-tickets-${month}.pdf"` } });
}
