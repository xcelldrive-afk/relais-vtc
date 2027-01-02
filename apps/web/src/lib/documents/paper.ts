/**
 * Contenu d'un devis, d'une facture, d'un avoir ou d'un bon à l'en-tête du chauffeur, indépendant du dessin (paper-pdf.ts) :
 * la même description sert au PDF et à la page vue par le client. Aucune mention inventée.
 */
import { formatEuros, formatHundredths, freeTotals, lineTotal, splitTtc, type FreeLine } from "@relais/shared";
import { dueOn, validUntil, type FreeDocument } from "./free";
import { rideDesignation, type DocumentPdfData } from "./layout";
import type { Logo, Seller } from "./letterhead";

export type PaperLine = { label: string; qty: string; unitHt: string; vat: string; total: string };
export type Paper = {
  title: string; number: string | null; warning: string | null; seller: Seller; logo: Logo | null;
  meta: [string, string][]; client: { heading: string; lines: string[] }; details: [string, string][];
  lines: PaperLine[]; totals: { label: string; value: string; strong?: boolean }[]; note: string | null; payment: string[]; mentions: string[];
  agreement: { signed: string } | "to_sign" | null;
};

const MISSING = "à compléter";
export const paperDate = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
const stamp = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
const isoDay = (s: string) => s.split("-").reverse().join("/");
const rate = (bp: number) => `${String(bp / 100).replace(".", ",")} %`;
// Mention de franchise : l'ancienne référence reste admise jusqu'au 30/06/2028, voir docs/release/devis-factures.md.
export const FRANCHISE = "TVA non applicable, art. 293 B du CGI.";
export const TEST_WARNING = "MODE TEST, sans valeur comptable";
export const iban = (s: string) => s.replace(/(.{4})/g, "$1 ").trim();

const TITLES = { devis: "Devis", facture: "Facture", avoir: "Avoir" } as const;

function amounts(lines: FreeLine[], franchise: boolean): Pick<Paper, "lines" | "totals"> {
  const t = freeTotals(lines);
  return {
    lines: lines.map((l) => ({
      label: l.label, qty: formatHundredths(l.qty), unitHt: formatEuros(splitTtc(l.unit, l.vat).htCents), vat: franchise ? "0 %" : rate(l.vat), total: formatEuros(lineTotal(l)),
    })),
    totals: [
      { label: "Total HT", value: formatEuros(t.htCents) },
      ...(franchise ? [{ label: "TVA", value: formatEuros(0) }] : t.shares.map((s) => ({ label: `TVA ${rate(s.vat)}`, value: formatEuros(s.vatCents) }))),
      { label: "Total TTC", value: formatEuros(t.ttcCents), strong: true },
    ],
  };
}

/** Retard de paiement : l'indemnité de 40 € ne concerne que les clients professionnels. */
const latePayment = (pro: boolean) => pro
  ? "Retard de paiement : pénalités au taux de 3 fois le taux d'intérêt légal, exigibles sans rappel, et indemnité forfaitaire de 40 € pour frais de recouvrement (art. L441-10 du Code de commerce)."
  : "Retard de paiement : pénalités au taux d'intérêt légal, exigibles sans rappel.";

export function freePaper(d: FreeDocument, seller: Seller, logo: Logo | null): Paper {
  const franchise = seller.vatRegime === "franchise";
  const day = d.issuedAt ?? new Date();
  const until = validUntil(d), due = dueOn(d);
  return {
    title: TITLES[d.kind], number: d.number, warning: !d.number ? "BROUILLON, sans valeur" : d.testMode ? TEST_WARNING : null, seller, logo,
    meta: [
      ["Date", paperDate(day)],
      ...(until ? [["Valable jusqu'au", paperDate(until)] as [string, string]] : []),
      ...(due ? [["À régler", d.dueDays === 0 ? "à réception" : `avant le ${paperDate(due)}`] as [string, string]] : []),
      ...(d.serviceOn ? [["Prestation", isoDay(d.serviceOn)] as [string, string]] : []),
      ...(d.orderRef ? [["Bon de commande", d.orderRef] as [string, string]] : []),
    ],
    client: {
      heading: d.kind === "devis" ? "Client" : "Facturé à",
      lines: [d.clientName, ...(d.clientAddress ? [d.clientAddress] : []), ...(d.clientSiret ? [`${d.clientSiret.length === 9 ? "SIREN" : "SIRET"} ${d.clientSiret}`] : []), ...(d.clientVat ? [`TVA ${d.clientVat}`] : [])],
    },
    details: [], ...amounts(d.lines, franchise), note: d.note,
    payment: d.kind === "avoir" ? [] : [
      ...(d.kind === "facture" && d.paidOn ? [`Facture réglée le ${isoDay(d.paidOn)}.`] : []),
      ...(seller.iban ? [`Règlement par virement : IBAN ${iban(seller.iban)}`] : []),
    ],
    mentions: [
      ...(franchise ? [FRANCHISE] : []), "Nature de l'opération : prestation de services.",
      ...(d.kind === "facture" ? ["Escompte pour paiement anticipé : néant.", latePayment(d.clientPro)] : []),
      ...(d.kind === "devis" ? ["Devis gratuit. Prix en euros, toutes taxes comprises, fermes pendant la durée de validité."] : []),
    ],
    agreement: d.kind !== "devis" ? null : d.acceptedAt ? { signed: `Accepté en ligne le ${stamp(d.acceptedAt)} par ${d.acceptedName}` } : "to_sign",
  };
}

const RIDE_TITLES = { facture: "Facture", bon_reservation: "Bon de réservation", bon_commande: "Bon de commande", devis: "Devis" } as const;

/** Facture ou bon créé automatiquement par une course. */
export function ridePaper(d: DocumentPdfData, seller: Seller, logo: Logo | null): Paper {
  const invoice = d.kind === "facture", b = d.booking, subcontracting = invoice && /sous-traitance/i.test(d.title ?? "");
  const known = d.vatBp !== null, to = d.details?.recipient ?? null;
  const bill = invoice && d.amountCents !== null ? amounts((d.details?.lines ?? [{ label: rideDesignation(d), qty: 100, unit: d.amountCents }]).map((l) => ({ ...l, vat: d.vatBp ?? 0 })), d.vatBp === 0) : { lines: [], totals: [] };
  return {
    title: d.title ?? RIDE_TITLES[d.kind], number: d.number, warning: d.testMode ? TEST_WARNING : null, seller, logo,
    meta: [["Date", paperDate(d.issuedAt)], ["Course", b.reference], ...(invoice ? [["Prestation", paperDate(b.pickupAt)], ["À régler", "à réception"]] as [string, string][] : [["Réservée le", stamp(b.bookedAt)]] as [string, string][])],
    client: { heading: invoice ? "Facturé à" : "Client", lines: invoice && to ? [to.name, ...(to.contact ? [`À l'attention de ${to.contact}`] : []), ...(to.address ? [to.address] : []), ...(to.siret ? [`${to.siret.length === 9 ? "SIREN" : "SIRET"} ${to.siret}`] : []), ...(to.vat ? [`TVA ${to.vat}`] : [])] : [d.recipient] },
    details: [
      ["Prise en charge", stamp(b.pickupAt)], ["Départ", b.pickupAddress], ["Arrivée", b.dropoffAddress], ["Passagers", String(b.passengers)],
      ...(invoice ? [] : [["Véhicule", `${d.vehicle.label ?? MISSING}, ${d.vehicle.plate ?? `immatriculation ${MISSING}`}`], ["Registre VTC", seller.vtcRegistry ?? MISSING]] as [string, string][]),
    ],
    lines: known ? bill.lines : bill.lines.map((l) => ({ ...l, unitHt: MISSING, vat: MISSING })), totals: known ? bill.totals : bill.totals.map((t) => (t.strong ? t : { label: t.label.startsWith("TVA") ? "TVA" : t.label, value: MISSING })), note: null,
    payment: invoice && seller.iban ? [`Règlement par virement : IBAN ${iban(seller.iban)}`] : [],
    mentions: invoice ? [...(d.vatBp === 0 ? [FRANCHISE] : []), "Nature de l'opération : prestation de services.", "Escompte pour paiement anticipé : néant.", latePayment(subcontracting || !!to?.siret)] : [],
    agreement: null,
  };
}
