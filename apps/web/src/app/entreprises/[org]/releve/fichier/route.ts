/** Relevé mensuel d'une société (PDF, ou CSV avec ?format=csv). Référents seulement. */
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { buildBusinessStatementPdf, businessStatementCsv, getBusinessStatement } from "@/lib/business-statement";
import { parseMonth } from "@/lib/documents/list";
import { hasFullApp } from "@/lib/pilot-config";

export const dynamic = "force-dynamic";
const refuse = (message: string, status: number) => new Response(message, { status, headers: { "cache-control": "no-store" } });

export async function GET(req: Request, { params }: { params: Promise<{ org: string }> }) {
  if (!hasFullApp(process.env)) return refuse("Page introuvable.", 404);
  const user = await getCurrentUser();
  if (!user || !user.emailVerified) return refuse("Connectez-vous pour télécharger ce relevé.", 401);
  const { org } = await params, url = new URL(req.url), month = parseMonth(url.searchParams.get("mois") ?? undefined);
  const s = z.uuid().safeParse(org).success ? await getBusinessStatement(user.id, org, month) : null;
  if (!s) return refuse("Relevé introuvable.", 404);
  const csv = url.searchParams.get("format") === "csv";
  return new Response(csv ? businessStatementCsv(s) : Buffer.from(await buildBusinessStatementPdf(s)), {
    headers: { "content-type": csv ? "text/csv; charset=utf-8" : "application/pdf", "content-disposition": `attachment; filename="releve-courses-${month}.${csv ? "csv" : "pdf"}"`, "cache-control": "private, no-store" },
  });
}
