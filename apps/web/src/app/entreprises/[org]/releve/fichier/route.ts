/** Relevé mensuel d'une société (PDF, ou CSV avec ?format=csv). Référents seulement. */
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { buildBusinessStatementPdf, businessStatementCsv, getBusinessStatement, parseBusinessStatementMode, scopeBusinessStatement } from "@/lib/business-statement";
import { parseMonth } from "@/lib/documents/list";
import { hasFullApp } from "@/lib/pilot-config";

export const dynamic = "force-dynamic";
const refuse = (message: string, status: number) => new Response(message, { status, headers: { "cache-control": "no-store" } });

export async function GET(req: Request, { params }: { params: Promise<{ org: string }> }) {
  if (!hasFullApp(process.env)) return refuse("Page introuvable.", 404);
  const user = await getCurrentUser();
  if (!user || !user.emailVerified) return refuse("Connectez-vous pour télécharger ce relevé.", 401);
  const { org } = await params, url = new URL(req.url), month = parseMonth(url.searchParams.get("mois") ?? undefined);
  // Ne jamais transformer des paramètres ambigus en export de toutes les courses.
  for (const key of ["mois","centre","mode","format"]) {
    if (url.searchParams.getAll(key).length > 1) return refuse("Paramètres du relevé ambigus.", 400);
  }
  const mode = parseBusinessStatementMode(url.searchParams.get("mode") ?? undefined);
  if (!mode) return refuse("Type de relevé invalide.", 400);
  const format = url.searchParams.get("format");
  if (format !== null && format !== "pdf" && format !== "csv") return refuse("Format invalide.", 400);
  const s = z.uuid().safeParse(org).success ? await getBusinessStatement(user.id, org, month) : null;
  if (!s) return refuse("Relevé introuvable.", 404);
  const scope = scopeBusinessStatement(s, url.searchParams.get("centre") ?? undefined);
  if (scope.kind === "limit") return refuse("Le relevé atteint la limite de lecture. Contactez Relais VTC pour obtenir un relevé complet.", 409);
  if (scope.kind !== "ok") return refuse("Centre introuvable pour ce mois.", 404);
  const csv = format === "csv";
  const suffix = (scope.statement.selectedCenter ? "-centre" : "") + (mode === "synthese" ? "-synthese" : "");
  return new Response(csv ? businessStatementCsv(scope.statement, mode) : Buffer.from(await buildBusinessStatementPdf(scope.statement, mode)), {
    headers: { "content-type": csv ? "text/csv; charset=utf-8" : "application/pdf", "content-disposition": `attachment; filename="releve-courses-${month}${suffix}.${csv ? "csv" : "pdf"}"`, "cache-control": "private, no-store" },
  });
}
