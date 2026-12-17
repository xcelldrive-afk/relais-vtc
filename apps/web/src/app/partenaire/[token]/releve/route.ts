/** Relevé de commissions téléchargé par le partenaire depuis son espace (PDF, ou CSV avec ?format=csv). */
import { getPortal } from "@/lib/partner-portal";
import { buildStatementPdf, statementCsv, type StatementData } from "@/lib/partners-statement";

export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "private, no-store", "x-robots-tag": "noindex" };

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const url = new URL(req.url);
  const portal = await getPortal((await params).token, url.searchParams.get("mois") ?? undefined);
  if (!portal) return new Response("Ce lien n'est plus valable.", { status: 404, headers: NO_STORE });
  const data: StatementData = {
    driver: { name: portal.driver.company, address: portal.driver.address, siret: portal.driver.siret },
    partner: { name: portal.partner.name, code: portal.partner.code },
    month: portal.month,
    issuedAt: new Date(),
    rides: portal.rides.filter((r) => r.completed).map((r) => ({
      pickupAt: r.pickupAt, reference: r.reference, totalCents: r.totalCents, commissionBp: r.commissionBp, commissionCents: r.commissionCents,
    })),
  };
  const base = `releve-commissions-${portal.partner.code}-${portal.month}`;
  if (url.searchParams.get("format") === "csv") {
    return new Response(statementCsv(data), {
      headers: { ...NO_STORE, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${base}.csv"` },
    });
  }
  const bytes = await buildStatementPdf(data);
  return new Response(Buffer.from(bytes), {
    headers: { ...NO_STORE, "content-type": "application/pdf", "content-disposition": `attachment; filename="${base}.pdf"` },
  });
}
