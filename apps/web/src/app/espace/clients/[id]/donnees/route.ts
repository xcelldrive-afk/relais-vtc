/** Droit d'accès : toutes les données d'un client du chauffeur, en JSON. Réservé au chauffeur qui le détient. */
import { requireDriverId } from "@/lib/auth";
import { clientExport, exportFileName } from "@/lib/client-privacy";
import { getClient } from "@/lib/clients";
import { getProfile } from "@/lib/drivers/profile";

export const dynamic = "force-dynamic";
const NO_STORE = { "cache-control": "private, no-store" };

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  let driverId: string;
  try {
    driverId = await requireDriverId();
  } catch {
    return new Response("Connecte-toi pour télécharger ces données.", { status: 401, headers: NO_STORE });
  }
  const [client, profile] = await Promise.all([getClient(driverId, (await params).id), getProfile(driverId)]);
  if (!client) return new Response("Client introuvable.", { status: 404, headers: NO_STORE });
  const now = new Date();
  return new Response(JSON.stringify(clientExport(client, profile?.companyName ?? "Chauffeur", now), null, 2), {
    headers: { ...NO_STORE, "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="${exportFileName(client.fullName, now)}"` },
  });
}
