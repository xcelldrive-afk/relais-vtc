import { requireDriverId } from "@/lib/auth";
import { readReceipt } from "@/lib/drivers/receipts";

export const dynamic = "force-dynamic";
const headers = { "cache-control": "private, no-store", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow", "content-security-policy": "default-src 'none'; sandbox" };

/** Le ticket d'une dépense du chauffeur connecté. Même réponse pour un ticket absent et pour celui d'un autre. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const driverId = await requireDriverId().catch(() => null);
  const image = driverId ? await readReceipt(driverId, (await params).id).catch(() => null) : null;
  if (!image) return new Response("Ticket introuvable.", { status: 404, headers: { ...headers, "content-type": "text/plain; charset=utf-8" } });
  return new Response(Buffer.from(image), { headers: { ...headers, "content-type": "image/jpeg", "content-disposition": 'inline; filename="ticket.jpg"' } });
}
