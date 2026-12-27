/** Relevé de commissions d'un partenaire pour un mois (PDF, ou CSV avec ?format=csv). Réservé au chauffeur qui le détient. */
import { requireDriverId } from "@/lib/auth";
import { parseMonth } from "@/lib/documents/list";
import { getBilling } from "@/lib/drivers/billing";
import { getProfile } from "@/lib/drivers/profile";
import { getPartner } from "@/lib/partners";
import { buildStatementPdf, statementCsv, type StatementData } from "@/lib/partners-statement";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  let driverId: string;
  try {
    driverId = await requireDriverId();
  } catch {
    return new Response("Connecte-toi pour télécharger ce relevé.", { status: 401, headers: { "cache-control": "no-store" } });
  }
  const url = new URL(req.url);
  const month = parseMonth(url.searchParams.get("mois") ?? undefined);
  const partner = await getPartner(driverId, (await params).id, month);
  if (!partner) return new Response("Partenaire introuvable.", { status: 404, headers: { "cache-control": "no-store" } });
  const [profile, billing] = await Promise.all([getProfile(driverId), getBilling(driverId)]);
  const data: StatementData = {
    driver: { name: profile?.companyName ?? "Chauffeur", address: billing.address, siret: billing.siret },
    partner: { name: partner.name, code: partner.code },
    month,
    issuedAt: new Date(),
    rides: partner.rides.filter((r) => r.completed).map((r) => ({
      pickupAt: r.pickupAt, reference: r.reference, totalCents: r.totalCents, commissionBp: r.commissionBp, commissionCents: r.commissionCents,
    })),
  };
  const base = `releve-commissions-${partner.code}-${month}`;
  if (url.searchParams.get("format") === "csv") {
    return new Response(statementCsv(data), {
      headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${base}.csv"`, "cache-control": "private, no-store" },
    });
  }
  const bytes = await buildStatementPdf(data);
  return new Response(Buffer.from(bytes), {
    headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${base}.pdf"`, "cache-control": "private, no-store" },
  });
}
