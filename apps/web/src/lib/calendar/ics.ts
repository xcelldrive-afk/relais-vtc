/**
 * Fichier iCalendar (RFC 5545) des courses d'un chauffeur, pour l'abonnement depuis Google Agenda ou un téléphone.
 * Minimal : ni téléphone, ni e-mail, ni prix, ni notes (le calendrier est copié chez Google ou Apple).
 */
import { STATUS_LABELS } from "@/lib/booking-labels";

export type FeedRide = {
  id: string;
  reference: string;
  pickupAt: Date;
  durationS: number | null;
  pickupAddress: string;
  dropoffAddress: string;
  status: string;
  /** Nom du client : seulement pour le détenteur. */
  clientName: string | null;
  /** false : course confiée à un collègue (elle ne bloque pas le créneau). */
  drivenByMe: boolean;
};

const DEFAULT_MINUTES = 45;
const PROVISIONAL = new Set(["draft", "quoted"]);

/** 20261218T073000Z */
export const utc = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Échappement des valeurs texte : \ ; , et sauts de ligne. */
export const text = (v: string) => v.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Plie une ligne à 75 octets (suite précédée d'une espace) sans couper un caractère. */
export function fold(line: string): string {
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = Buffer.byteLength(ch, "utf8");
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + n > limit) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

function summary(r: FeedRide): string {
  if (!r.clientName) return "Course d'un collègue";
  return r.drivenByMe ? `Course · ${r.clientName}` : `Confiée à un collègue · ${r.clientName}`;
}

export function buildIcs(rides: FeedRide[], opts: { now: Date; siteUrl: string | null }): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//XCELL Cars and Services//Relais VTC//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Relais VTC · mes courses",
    "X-WR-TIMEZONE:Europe/Paris",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  const site = opts.siteUrl?.replace(/\/+$/, "") ?? null;
  for (const r of rides) {
    const end = new Date(r.pickupAt.getTime() + (r.durationS ?? DEFAULT_MINUTES * 60) * 1000);
    const description = [
      `Départ : ${r.pickupAddress}`,
      `Arrivée : ${r.dropoffAddress}`,
      `Référence : ${r.reference}`,
      `Statut : ${STATUS_LABELS[r.status] ?? r.status}`,
    ].join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${r.id}@relais-vtc`,
      `DTSTAMP:${utc(opts.now)}`,
      `DTSTART:${utc(r.pickupAt)}`,
      `DTEND:${utc(end)}`,
      `SUMMARY:${text(summary(r))}`,
      `LOCATION:${text(r.pickupAddress)}`,
      `DESCRIPTION:${text(description)}`,
      `STATUS:${PROVISIONAL.has(r.status) ? "TENTATIVE" : "CONFIRMED"}`,
      `TRANSP:${r.drivenByMe ? "OPAQUE" : "TRANSPARENT"}`,
      ...(site ? [`URL:${site}/espace/courses/${r.id}`] : []),
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
