/**
 * Relevé mensuel des commissions d'un partenaire apporteur (PDF et CSV), à lui envoyer.
 * Minimal : ni nom ni téléphone de client. Ce n'est pas une facture.
 */
import { formatEuros } from "@relais/shared";
import { csvCell } from "@/lib/documents/list";
import type { Section } from "@/lib/documents/layout";
import { renderSectionsPdf } from "@/lib/documents/render";

export type StatementRide = { pickupAt: Date; reference: string; totalCents: number; commissionBp: number; commissionCents: number };

export type StatementData = {
  driver: { name: string; address: string | null; siret: string | null };
  partner: { name: string; code: string };
  month: string;
  issuedAt: Date;
  rides: StatementRide[];
};

const frDate = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
const monthLabel = (m: string) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));
const pct = (bp: number) => `${String(bp / 100).replace(".", ",")} %`;
const plain = (c: number) => (c / 100).toFixed(2).replace(".", ",");

function totals(rides: StatementRide[]) {
  return {
    revenue: rides.reduce((s, r) => s + r.totalCents, 0),
    commission: rides.reduce((s, r) => s + r.commissionCents, 0),
  };
}

export function statementLayout(s: StatementData): Section[] {
  const t = totals(s.rides);
  return [
    { emphasis: "title", lines: ["Relevé de commissions", s.partner.name, `Période : ${monthLabel(s.month)}`] },
    {
      heading: "Émis par",
      lines: [s.driver.name, s.driver.address ?? "Adresse à compléter", s.driver.siret ? `SIRET ${s.driver.siret}` : "SIRET à compléter"],
    },
    {
      heading: "Courses terminées apportées",
      lines: s.rides.length === 0
        ? ["Aucune course terminée sur la période."]
        : s.rides.map((r) => `${frDate(r.pickupAt)} · ${r.reference} · ${formatEuros(r.totalCents)} TTC · ${pct(r.commissionBp)} · commission ${formatEuros(r.commissionCents)}`),
    },
    {
      emphasis: "total",
      lines: [`Courses : ${s.rides.length} · chiffre TTC ${formatEuros(t.revenue)}`, `Commission due : ${formatEuros(t.commission)}`],
    },
    {
      emphasis: "small",
      lines: [
        `Relevé indicatif établi le ${frDate(s.issuedAt)} : ce n'est pas une facture. Règlement par virement ou bons d'achat, selon votre accord.`,
        "Commission calculée sur le prix TTC des courses terminées, au taux figé lors de la réservation.",
      ],
    },
  ];
}

export async function buildStatementPdf(s: StatementData): Promise<Uint8Array> {
  const pdf = await renderSectionsPdf(statementLayout(s), {
    title: `Relevé de commissions ${s.partner.name} ${s.month}`, author: s.driver.name, createdAt: s.issuedAt,
  });
  return pdf.save({ useObjectStreams: false });
}

/** CSV pour Excel (France) : BOM, « ; », virgule décimale, ligne de total. */
export function statementCsv(s: StatementData): string {
  const t = totals(s.rides);
  const lines = [
    "Date;Référence;Montant TTC;Taux;Commission",
    ...s.rides.map((r) => [frDate(r.pickupAt), r.reference, plain(r.totalCents), pct(r.commissionBp), plain(r.commissionCents)].map(csvCell).join(";")),
    ["Total", "", plain(t.revenue), "", plain(t.commission)].map(csvCell).join(";"),
  ];
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
