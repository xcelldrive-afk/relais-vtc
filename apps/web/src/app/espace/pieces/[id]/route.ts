/** Ouvre une pièce justificative (le chauffeur qui l'a déposée, ou XCELL) : redirection vers une adresse signée de 5 minutes. */
import { getCurrentUser } from "@/lib/auth";
import { documentUrl } from "@/lib/drivers/documents";

export const dynamic = "force-dynamic";
const NO_STORE = { "cache-control": "private, no-store" };

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Connecte-toi pour ouvrir cette pièce.", { status: 401, headers: NO_STORE });
  const url = await documentUrl(user.id, (await params).id);
  if (!url) return new Response("Pièce introuvable.", { status: 404, headers: NO_STORE });
  return new Response(null, { status: 307, headers: { ...NO_STORE, location: url } });
}
