/** Relevé mensuel d'une société : ses courses faites, par centre de coûts. Ce n'est pas une facture : chaque course a la sienne. */
import { formatEuros } from "@relais/shared";
import { withUser } from "@/lib/db";
import type { Section } from "@/lib/documents/layout";
import { csvCell } from "@/lib/documents/list";
import { renderSectionsPdf } from "@/lib/documents/render";

export type BusinessRide = {
  reference: string; absent: boolean; pickupAt: Date; from: string; to: string; traveller: string | null;
  center: string; centerLabel: string; cents: number; invoice: string | null; token: string;
};
export type BusinessStatement = { company: string; month: string; issuedAt: Date; rides: BusinessRide[]; selectedCenter?: { code: string; label: string } };
export type BusinessStatementMode = "detail" | "synthese";

/** null : pas référent de cette société. */
export async function getBusinessStatement(userId: string, org: string, month: string, now: Date = new Date()): Promise<BusinessStatement | null> {
  const [names, rows] = await withUser(userId, (sql) => [
    sql`SELECT o.name FROM app.business_orgs o JOIN app.business_members m ON m.org_id = o.id WHERE o.id = ${org}::uuid AND m.user_id = ${userId} AND m.role = 'manager'`,
    sql`SELECT * FROM app.business_month_statement(${org}::uuid, ${`${month}-01`}::date)`,
  ]);
  const company = (names as { name: string }[])[0]?.name;
  if (!company) return null;
  type R = { reference: string; status: string; pickup_at: string | Date; pickup_address: string; dropoff_address: string; traveller: string | null; center_code: string; center_label: string; due_cents: string | number; invoice_number: string | null; tracking_token: string };
  return {
    company, month, issuedAt: now,
    rides: (rows as R[]).map((r) => ({
      reference: r.reference, absent: r.status === "no_show", pickupAt: new Date(r.pickup_at), from: r.pickup_address, to: r.dropoff_address, traveller: r.traveller,
      center: r.center_code, centerLabel: r.center_label, cents: Number(r.due_cents), invoice: r.invoice_number, token: r.tracking_token,
    })),
  };
}

/** Le SQL 0097 limite à 2000 lignes : à la limite, le relevé peut être tronqué. */
export function scopeBusinessStatement(s: BusinessStatement, center: unknown):
  { kind: "ok"; statement: BusinessStatement } | { kind: "limit" | "invalid" } {
  if (s.rides.length >= 2000) return { kind: "limit" };
  if (center === undefined || center === "") return { kind: "ok", statement: s };
  if (typeof center !== "string") return { kind: "invalid" };
  const rides = s.rides.filter(r => r.center === center);
  if (!rides.length) return { kind: "invalid" };
  return { kind: "ok", statement: { ...s, rides, selectedCenter: { code: center, label: rides[0]!.centerLabel } } };
}

export function parseBusinessStatementMode(mode: unknown): BusinessStatementMode | null {
  return mode === undefined || mode === "detail" ? "detail" : mode === "synthese" ? "synthese" : null;
}

export const statementTotal = (rides: BusinessRide[]) => rides.reduce((s, r) => s + r.cents, 0);

/** Un total par centre de coûts, dans l'ordre des codes. */
export function byCenter(rides: BusinessRide[]): { code: string; label: string; rides: number; cents: number }[] {
  const m = new Map<string, { code: string; label: string; rides: number; cents: number }>();
  for (const r of rides) {
    const c = m.get(r.center) ?? { code: r.center, label: r.centerLabel, rides: 0, cents: 0 };
    c.rides++; c.cents += r.cents; m.set(r.center, c);
  }
  return [...m.values()].sort((a, b) => a.code.localeCompare(b.code, "fr"));
}

const day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
export const monthLabel = (m: string) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));
const plain = (c: number) => (c / 100).toFixed(2).replace(".", ",");
const courses = (n: number) => `${n} course${n > 1 ? "s" : ""}`;

export function businessStatementLayout(s: BusinessStatement, mode: BusinessStatementMode = "detail"): Section[] {
  return [
    { emphasis: "title", lines: [mode === "synthese" ? "Synthèse mensuelle des courses" : "Relevé mensuel des courses", s.company, `Période : ${monthLabel(s.month)}`, ...(s.selectedCenter ? [`Centre : ${s.selectedCenter.code}, ${s.selectedCenter.label}`] : [])] },
    { heading: "Par centre de coûts", lines: s.rides.length ? byCenter(s.rides).map((c) => `${c.code}, ${c.label} : ${courses(c.rides)}, ${formatEuros(c.cents)} TTC`) : ["Aucune course sur la période."] },
    ...(mode === "detail" && s.rides.length ? [{ heading: "Détail", lines: s.rides.map((r) =>
      `${day(r.pickupAt)}, ${r.reference}, ${r.center}, ${r.traveller ?? "voyageur non renseigné"} : ${r.from} vers ${r.to}. ${r.absent ? "Voyageur absent, " : ""}${formatEuros(r.cents)} TTC${r.invoice ? `, facture ${r.invoice}` : ""}`) }] : []),
    { emphasis: "total", lines: [`Total : ${courses(s.rides.length)}, ${formatEuros(statementTotal(s.rides))} TTC`] },
    { emphasis: "small", lines: [`Relevé établi le ${day(s.issuedAt)}. Ce n'est pas une facture : chaque course a sa propre facture. Mode test : aucun paiement réel.`] },
  ];
}

export async function buildBusinessStatementPdf(s: BusinessStatement, mode: BusinessStatementMode = "detail"): Promise<Uint8Array> {
  const pdf = await renderSectionsPdf(businessStatementLayout(s, mode), { title: `Relevé des courses ${s.company} ${s.month}`, author: "Relais VTC", createdAt: s.issuedAt });
  return pdf.save({ useObjectStreams: false });
}

/** CSV pour Excel (France). */
export function businessStatementCsv(s: BusinessStatement, mode: BusinessStatementMode = "detail"): string {
  const rows = mode === "synthese" ? [
    ["Centre", "Libellé", "Courses", "Montant TTC"],
    ...byCenter(s.rides).map(c => [c.code,c.label,String(c.rides),plain(c.cents)]),
    ["Total","",String(s.rides.length),plain(statementTotal(s.rides))],
  ] : [
    ["Date", "Référence", "Centre", "Libellé", "Voyageur", "Départ", "Arrivée", "État", "Montant TTC", "Facture"],
    ...s.rides.map((r) => [day(r.pickupAt), r.reference, r.center, r.centerLabel, r.traveller ?? "", r.from, r.to, r.absent ? "Voyageur absent" : "Terminée", plain(r.cents), r.invoice ?? ""]),
    ["Total", "", "", "", "", "", "", "", plain(statementTotal(s.rides)), ""],
  ];
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";
}
