/** Relevé mensuel d'un client (PDF, ou CSV avec ?format=csv). Réservé au chauffeur qui le facture. */
import { requireDriverId } from "@/lib/auth";
import { buildClientStatementPdf, clientStatementCsv, getClientStatement } from "@/lib/client-statement";
import { parseMonth } from "@/lib/documents/list";
import { hasFullApp } from "@/lib/pilot-config";

export const dynamic = "force-dynamic";
const refuse = (message: string, status: number) => new Response(message, { status, headers: { "cache-control": "no-store" } });

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!hasFullApp(process.env)) return refuse("Page introuvable.", 404);
  let driverId: string;
  try {
    driverId = await requireDriverId();
  } catch {
    return refuse("Connecte-toi pour télécharger ce relevé.", 401);
  }
  const url = new URL(req.url), month = parseMonth(url.searchParams.get("mois") ?? undefined), csv = url.searchParams.get("format") === "csv";
  const s = await getClientStatement(driverId, (await params).id, month);
  if (!s) return refuse("Client introuvable.", 404);
  return new Response(csv ? clientStatementCsv(s) : Buffer.from(await buildClientStatementPdf(s)), {
    headers: { "content-type": csv ? "text/csv; charset=utf-8" : "application/pdf", "content-disposition": `attachment; filename="releve-courses-${month}.${csv ? "csv" : "pdf"}"`, "cache-control": "private, no-store" },
  });
}
