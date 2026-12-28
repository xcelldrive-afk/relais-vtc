/**
 * Contenu d'un document de course (facture, bon de réservation, bon de commande), indépendant du rendu PDF.
 * Règle : aucune mention inventée ; ce qui manque s'affiche « à compléter ». Aucun téléphone ni e-mail du client.
 */
import { formatEuros, splitTtc } from "@relais/shared";

export type DocumentPdfData = {
  kind: "facture" | "bon_reservation" | "bon_commande" | "devis";
  title: string | null;
  number: string;
  issuedAt: Date;
  amountCents: number | null;
  vatBp: number | null;
  testMode: boolean;
  recipient: string;
  seller: {
    name: string;
    address: string | null;
    siret: string | null;
    vatRegime: "franchise" | "assujetti" | null;
    vatNumber: string | null;
    vtcRegistry: string | null;
  };
  booking: { reference: string; bookedAt: Date; pickupAddress: string; dropoffAddress: string; pickupAt: Date; passengers: number };
  vehicle: { label: string | null; plate: string | null };
  /** Figés à l'émission (0119) ; absents sur un document plus ancien. */
  details?: InvoiceDetails | null;
};
export type InvoiceDetails = {
  recipient: { name: string; contact?: string | null; address?: string | null; siret?: string | null; vat?: string | null } | null;
  lines: { label: string; qty: number; unit: number }[] | null;
};

export type Section = { heading?: string; lines: string[]; emphasis?: "title" | "warning" | "total" | "small" };

const KIND_TITLES: Record<DocumentPdfData["kind"], string> = {
  facture: "Facture",
  bon_reservation: "Bon de réservation",
  bon_commande: "Bon de commande",
  devis: "Devis",
};

const MISSING = "à compléter";
const dateTime = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
const date = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);

/** Désignation de la course sur une facture : transport ou sous-traitance, client absent, attente comprise. */
export function rideDesignation(d: DocumentPdfData): string {
  const title = d.title ?? "", b = d.booking;
  const subcontracting = /sous-traitance/i.test(title), absent = /client absent/i.test(title), waited = /attente .*comprise/i.test(title);
  return `${subcontracting ? "Sous-traitance de transport de personnes" : "Transport de personnes"}${absent ? ", client absent au rendez-vous" : ""}${waited ? ", attente comprise" : ""} : ${b.pickupAddress} -> ${b.dropoffAddress}, le ${date(b.pickupAt)}`;
}

export function documentLayout(d: DocumentPdfData): Section[] {
  const title = d.title ?? KIND_TITLES[d.kind];
  const isInvoice = d.kind === "facture";
  const subcontracting = isInvoice && /sous-traitance/i.test(title);
  const sections: Section[] = [{ lines: [`${title} n° ${d.number}`, `Date : ${date(d.issuedAt)}`], emphasis: "title" }];
  if (d.testMode) sections.push({ lines: ["MODE TEST — sans valeur comptable"], emphasis: "warning" });

  const s = d.seller;
  const vatLine =
    s.vatRegime === "franchise"
      ? "TVA non applicable, art. 293 B du CGI"
      : s.vatRegime === "assujetti"
        ? `N° de TVA : ${s.vatNumber ?? MISSING}`
        : `Régime de TVA : ${MISSING}`;
  sections.push({
    heading: "Émetteur",
    lines: [s.name, `Adresse : ${s.address ?? MISSING}`, `SIRET : ${s.siret ?? MISSING}`, ...(isInvoice ? [vatLine] : []), ...(subcontracting ? [] : [`Registre VTC : ${s.vtcRegistry ?? MISSING}`])],
  });
  sections.push({ heading: isInvoice ? "Facturé à" : "Client", lines: [d.recipient] });

  const b = d.booking;
  sections.push({
    heading: "Course",
    lines: [
      `Référence : ${b.reference}`,
      ...(isInvoice ? [] : [`Réservation faite le ${dateTime(b.bookedAt)}`]),
      `Prise en charge : ${dateTime(b.pickupAt)}`,
      `Départ : ${b.pickupAddress}`,
      `Arrivée : ${b.dropoffAddress}`,
      `Passagers : ${b.passengers}`,
      ...(isInvoice ? [] : [`Véhicule : ${d.vehicle.label ?? MISSING}, ${d.vehicle.plate ?? `immatriculation ${MISSING}`}`]),
    ],
  });

  if (isInvoice && d.amountCents !== null) {
    const { htCents, vatCents } = splitTtc(d.amountCents, d.vatBp);
    const designation = rideDesignation(d);
    const vatTotal =
      d.vatBp === null ? `TVA : ${MISSING}` : d.vatBp === 0 ? "TVA : 0,00 €" : `TVA ${d.vatBp / 100} % : ${formatEuros(vatCents)}`;
    sections.push({ heading: "Détail", lines: [designation] });
    sections.push({ lines: [`Total HT : ${formatEuros(htCents)}`, vatTotal, `Total TTC : ${formatEuros(d.amountCents)}`], emphasis: "total" });
    sections.push({
      lines: [
        "Paiement : à réception de la facture. Pas d'escompte pour paiement anticipé.",
        ...(subcontracting
          ? ["En cas de retard de paiement : pénalités au taux de 3 fois le taux d'intérêt légal et indemnité forfaitaire de 40 € pour frais de recouvrement (art. L441-10 du Code de commerce)."]
          : []),
      ],
      emphasis: "small",
    });
  }
  return sections;
}

// Caractères que la police standard du PDF (WinAnsi) sait écrire, en plus du Latin-1.
const WIN_ANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");
const REPLACE: Record<string, string> = { "\u202f": " ", "\u00a0": " ", "\u2009": " ", "→": "->", "←": "<-", "≈": "~", "Ł": "L", "ł": "l" };

/** Texte écrivable avec la police standard : espaces fines et flèches remplacées, accents rares simplifiés. */
export function pdfSafe(s: string): string {
  let out = "";
  for (const ch of s) {
    if (REPLACE[ch] !== undefined) out += REPLACE[ch];
    else if ((ch.charCodeAt(0) < 0x80 || (ch.charCodeAt(0) >= 0xa0 && ch.charCodeAt(0) <= 0xff)) && ch.length === 1) out += ch;
    else if (WIN_ANSI_EXTRA.has(ch)) out += ch;
    else {
      const base = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      out += base.length > 0 && [...base].every((c) => c.charCodeAt(0) < 0x80) ? base : "?";
    }
  }
  return out;
}
