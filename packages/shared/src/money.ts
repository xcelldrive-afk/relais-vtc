/**
 * Répartition de l'argent d'une course (montants en centimes, entiers).
 *
 * Règles (compétence relais-vtc-projet) :
 * 1. Les frais de carte Stripe sont retirés d'abord (1,5 % + 0,25 € par défaut, carte européenne standard).
 * 2. Les frais de plateforme et la commission du chauffeur qui partage sont calculés sur le montant restant.
 * 3. Le chauffeur qui roule reçoit le reste : la somme des parts est toujours égale au prix payé.
 *
 * Exemple de référence : 70 € avec 15 % de commission
 *   = 1,30 € Stripe, 3,44 € plateforme, 10,31 € partageur, 54,95 € chauffeur.
 *
 * La même formule existe en SQL (app.compute_split) : les deux doivent rester identiques.
 */

export type StripeFee = { basisPoints: number; fixedCents: number };

export const DEFAULT_STRIPE_FEE: StripeFee = { basisPoints: 150, fixedCents: 25 };

/** Frais de plateforme : 5 % sur les courses partagées, 15 % sur les réservations grand public. */
export const PLATFORM_FEE_BP = { share: 500, public: 1500 } as const;

/** Commission du chauffeur qui partage : 5 à 20 %, 10 % par défaut. */
export const SHARE_COMMISSION_BP = { min: 500, max: 2000, default: 1000 } as const;

/** Part du prix due si le client est absent au rendez-vous. Figée sur chaque course par la base (migration 0086). */
export const NO_SHOW_BP = 7500;

/**
 * Minutes d'attente avant de déclarer le client absent : 60 à l'aéroport, 45 à la gare, 15 ailleurs.
 * Le lieu lui-même, pas une rue ou un hôtel qui en porte le nom. Même règle en SQL : app.no_show_wait (0087).
 */
export function noShowWaitMin(pickupAddress: string): number {
  if (/(^|,)\s*a[ée]roport(?![\p{L}\p{N}_])/iu.test(pickupAddress) || /(?<![\p{L}\p{N}_])airport\s*(,|$)/iu.test(pickupAddress)) return 60;
  return /(^|,)\s*gare(?![\p{L}\p{N}_])/iu.test(pickupAddress) ? 45 : 15;
}

/** « 15 min », « 1 h ». */
export const waitLabel = (minutes: number) => (minutes % 60 === 0 && minutes > 0 ? `${minutes / 60} h` : `${minutes} min`);

export function noShowDueCents(totalCents: number, bp: number = NO_SHOW_BP): number {
  assertInt("totalCents", totalCents, 1);
  assertInt("bp", bp, 0, 10_000);
  return pct(totalCents, bp);
}

/** Attente du client : 15 min gratuites (60 à l'aéroport), puis 10 € par tranche de 15 min entamée, si le chauffeur choisit de la facturer (décision du 25/12/2026). */
export const WAITING_SLICE_MIN = 15;
export const WAITING_SLICE_CENTS = 1000;

/** Minutes gratuites selon le lieu de départ ; la gare reste à 15. Même règle en SQL : app.waiting_free (0089). */
export const waitingFreeMin = (pickupAddress: string) => (noShowWaitMin(pickupAddress) === 60 ? 60 : 15);

/** Même barème en SQL : app.waiting_amount (0089). */
export function waitingFeeCents(minutes: number, freeMin: number, sliceCents: number = WAITING_SLICE_CENTS): number {
  assertInt("minutes", minutes, 0);
  assertInt("freeMin", freeMin, 0);
  assertInt("sliceCents", sliceCents, 0);
  return Math.max(0, Math.ceil((minutes - freeMin) / WAITING_SLICE_MIN)) * sliceCents;
}

export type SplitInput = {
  totalCents: number;
  platformFeeBp: number;
  /** 0 quand la course n'est pas partagée. */
  sharerCommissionBp?: number;
  stripeFee?: StripeFee;
};

export type Split = {
  totalCents: number;
  stripeCents: number;
  platformCents: number;
  sharerCents: number;
  driverCents: number;
};

/** Arrondi au centime le plus proche, demi vers le haut (montants positifs). */
function pct(amountCents: number, bp: number): number {
  return Math.round((amountCents * bp) / 10_000);
}

function assertInt(name: string, value: number, min: number, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${name} invalide : ${value}`);
  }
}

export function computeSplit(input: SplitInput): Split {
  const { totalCents, platformFeeBp } = input;
  const sharerBp = input.sharerCommissionBp ?? 0;
  const fee = input.stripeFee ?? DEFAULT_STRIPE_FEE;

  assertInt("totalCents", totalCents, 1);
  assertInt("platformFeeBp", platformFeeBp, 0, 10_000);
  if (sharerBp !== 0) {
    assertInt("sharerCommissionBp", sharerBp, SHARE_COMMISSION_BP.min, SHARE_COMMISSION_BP.max);
  }

  const stripeCents = pct(totalCents, fee.basisPoints) + fee.fixedCents;
  const net = totalCents - stripeCents;
  if (net <= 0) throw new RangeError("Montant trop faible pour couvrir les frais de carte");

  const platformCents = pct(net, platformFeeBp);
  const sharerCents = pct(net, sharerBp);
  const driverCents = totalCents - stripeCents - platformCents - sharerCents;
  if (driverCents < 0) throw new RangeError("Répartition négative pour le chauffeur");

  return { totalCents, stripeCents, platformCents, sharerCents, driverCents };
}
