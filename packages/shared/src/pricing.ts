/**
 * Calcul du prix d'une course selon les tarifs d'un chauffeur (montants en centimes).
 * Le résultat est ensuite figé dans app.price_versions : il ne change plus après confirmation.
 */

import { surchargeAt, type SurchargeRule } from "./surcharge";

export type OptionKind = "baby_seat" | "child_seat" | "booster" | "welcome_sign" | "waiting" | "luggage" | "pet";

export const OPTION_LABELS: Record<OptionKind, string> = {
  baby_seat: "Siège bébé",
  child_seat: "Siège enfant",
  booster: "Rehausseur",
  welcome_sign: "Pancarte d'accueil",
  waiting: "Attente",
  luggage: "Bagage supplémentaire",
  pet: "Animal",
};

export type Tariff = {
  baseCents: number;
  perKmCents: number;
  perMinCents: number;
  minimumCents: number;
  /** Nuit, dimanche et jours fériés. Absent : aucune majoration. */
  surcharge?: SurchargeRule;
};

export type QuoteInput = {
  distanceM: number;
  durationS: number;
  tariff: Tariff;
  /** Heure de prise en charge, pour la majoration. Sans elle, le prix est celui de jour, en semaine. */
  pickupAt?: Date;
  /** Options choisies et quantité. */
  options?: Partial<Record<OptionKind, number>>;
  /** Prix fixés par le chauffeur pour chaque option (0 = offert). Une option absente n'est pas proposée. */
  optionPrices?: Partial<Record<OptionKind, number>>;
};

export type QuoteLine = { label: string; cents: number };

export type Quote = {
  totalCents: number;
  rideCents: number;
  optionsCents: number;
  minimumApplied: boolean;
  lines: QuoteLine[];
};

export class OptionUnavailableError extends Error {
  constructor(public readonly option: OptionKind) {
    super(`Option non proposée par ce chauffeur : ${OPTION_LABELS[option]}`);
  }
}

export function quote(input: QuoteInput): Quote {
  const { distanceM, durationS, tariff } = input;
  if (!(distanceM >= 0) || !(durationS >= 0)) throw new RangeError("Distance ou durée invalide");

  const km = distanceM / 1000;
  const min = durationS / 60;
  const kmCents = Math.round(km * tariff.perKmCents);
  const minCents = Math.round(min * tariff.perMinCents);
  const raw = tariff.baseCents + kmCents + minCents;
  const minimumApplied = raw < tariff.minimumCents;
  const dayCents = minimumApplied ? tariff.minimumCents : raw;
  const extra = input.pickupAt ? surchargeAt(tariff.surcharge, input.pickupAt) : null;
  const extraCents = extra ? Math.round((dayCents * extra.pct) / 100) : 0;
  const rideCents = dayCents + extraCents;

  const lines: QuoteLine[] = minimumApplied
    ? [{ label: "Course (tarif minimum)", cents: dayCents }]
    : [
        { label: "Prise en charge", cents: tariff.baseCents },
        { label: `Distance (${km.toFixed(1).replace(".", ",")} km)`, cents: kmCents },
        ...(minCents > 0 ? [{ label: `Temps (${Math.round(min)} min)`, cents: minCents }] : []),
      ];

  if (extra) lines.push({ label: extra.label, cents: extraCents });

  let optionsCents = 0;
  for (const [kind, qty] of Object.entries(input.options ?? {}) as [OptionKind, number][]) {
    if (!qty) continue;
    const unit = input.optionPrices?.[kind];
    if (unit === undefined) throw new OptionUnavailableError(kind);
    const cents = unit * qty;
    optionsCents += cents;
    lines.push({ label: qty > 1 ? `${OPTION_LABELS[kind]} × ${qty}` : OPTION_LABELS[kind], cents });
  }

  return { totalCents: rideCents + optionsCents, rideCents, optionsCents, minimumApplied, lines };
}

/** Affichage en euros, format français : 54,95 €. */
export function formatEuros(cents: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100);
}
