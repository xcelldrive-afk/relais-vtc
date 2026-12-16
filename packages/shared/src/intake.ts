/**
 * Brouillon de course tiré d'une demande collée (texte, capture, vocal).
 * L'IA renvoie un objet brut ; normalizeDraft le valide, le borne et signale ce qui reste à vérifier.
 * Le brouillon n'a aucun champ de prix : le prix vient toujours de la grille du chauffeur (quote()).
 */
import { z } from "zod";
import type { OptionKind } from "./pricing";
import { childSeatCandidates, normalizePhone, suggestVehicle, type VehicleCategory } from "./intake-rules";

export type DraftField =
  | "pickupAt"
  | "pickupAddress"
  | "dropoffAddress"
  | "passengers"
  | "luggage"
  | "flightNumber"
  | "trainNumber"
  | "options"
  | "clientName"
  | "clientPhone"
  | "vehicleCategory";

export type RideDraft = {
  isRideRequest: boolean;
  /** "YYYY-MM-DDTHH:mm", heure de Paris. */
  pickupAt: string | null;
  pickupAddress: string | null;
  dropoffAddress: string | null;
  passengers: number | null;
  luggage: number | null;
  /** "AF 7731" */
  flightNumber: string | null;
  trainNumber: string | null;
  options: Partial<Record<OptionKind, number>>;
  /** Choix à trancher par le chauffeur, par exemple [["child_seat", "booster"]]. */
  optionChoices: OptionKind[][];
  vehicleCategory: VehicleCategory;
  clientName: string | null;
  /** E.164 */
  clientPhone: string | null;
  notes: string | null;
  uncertain: DraftField[];
};

const OPTION_KINDS = ["baby_seat", "child_seat", "booster", "welcome_sign", "waiting", "luggage", "pet"] as const;
const VEHICLE_CATEGORIES = ["berline", "van", "premium", "electrique"] as const;

export const rawDraftSchema = z.object({
  isRideRequest: z.boolean().describe("true seulement si le message demande une course"),
  pickupAt: z.string().describe("Date et heure de prise en charge, heure de Paris, format YYYY-MM-DDTHH:mm").optional(),
  pickupAddress: z.string().describe("Adresse ou lieu de départ, tel qu'écrit dans le message").optional(),
  dropoffAddress: z.string().describe("Adresse ou lieu d'arrivée, tel qu'écrit dans le message").optional(),
  passengers: z.number().int().describe("Nombre total de passagers, enfants compris").optional(),
  luggage: z.number().int().describe("Nombre de valises ou bagages").optional(),
  flightNumber: z.string().describe("Numéro de vol, par exemple AF 7731").optional(),
  trainNumber: z.string().describe("Numéro de train").optional(),
  childAges: z.array(z.number().int()).describe("Âge en années de chaque enfant mentionné").optional(),
  options: z.array(z.enum(OPTION_KINDS)).describe("Options demandées explicitement (pancarte, animal, attente…)").optional(),
  vehicleCategory: z.enum(VEHICLE_CATEGORIES).describe("Seulement si le client demande un type de véhicule").optional(),
  clientName: z.string().describe("Nom ou prénom du client").optional(),
  clientPhone: z.string().describe("Numéro de téléphone du client s'il est écrit dans le message").optional(),
  notes: z.string().describe("Autre information utile au chauffeur, en une ou deux phrases").optional(),
});

export type RawDraft = z.infer<typeof rawDraftSchema>;

const jsonSchema = z.toJSONSchema(rawDraftSchema) as Record<string, unknown>;
delete jsonSchema.$schema;
/** Schéma JSON de l'outil donné à l'IA. */
export const RAW_DRAFT_JSON_SCHEMA = jsonSchema as {
  type: "object";
  properties?: Record<string, unknown>;
  required?: string[];
  [key: string]: unknown;
};

export class IntakeFormatError extends Error {
  constructor() {
    super("Réponse de lecture automatique hors format");
    this.name = "IntakeFormatError";
  }
}

const MAX_DAYS_AHEAD = 400;
const FLIGHT = /^([A-Z0-9]{2})\s?(\d{1,4}[A-Z]?)$/;

/** Décalage de Paris par rapport à UTC (en ms) à un instant donné. */
function parisOffsetMs(at: number): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(at));
  const v = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute")) - Math.floor(at / 60_000) * 60_000;
}

/** Instant UTC d'une heure locale de Paris "YYYY-MM-DDTHH:mm", ou null si la chaîne est illisible. */
function parisLocalToUtc(local: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number) as [number, number, number, number, number];
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const check = new Date(guess);
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d || h > 23 || mi > 59) return null;
  const first = guess - parisOffsetMs(guess);
  return guess - parisOffsetMs(first);
}

const text = (s: string | undefined) => (s && s.trim() ? s.trim() : null);

export function normalizeDraft(raw: unknown, now: Date): RideDraft {
  const parsed = rawDraftSchema.safeParse(raw);
  if (!parsed.success) throw new IntakeFormatError();
  const r = parsed.data;
  const uncertain = new Set<DraftField>();

  const empty: RideDraft = {
    isRideRequest: false,
    pickupAt: null,
    pickupAddress: null,
    dropoffAddress: null,
    passengers: null,
    luggage: null,
    flightNumber: null,
    trainNumber: null,
    options: {},
    optionChoices: [],
    vehicleCategory: "berline",
    clientName: null,
    clientPhone: null,
    notes: null,
    uncertain: [],
  };
  if (!r.isRideRequest) return empty;

  let pickupAt = text(r.pickupAt);
  if (pickupAt) {
    const at = parisLocalToUtc(pickupAt);
    if (at === null) {
      pickupAt = null;
      uncertain.add("pickupAt");
    } else if (at < now.getTime() || at > now.getTime() + MAX_DAYS_AHEAD * 86_400_000) {
      uncertain.add("pickupAt");
    }
  } else uncertain.add("pickupAt");

  const pickupAddress = text(r.pickupAddress);
  if (!pickupAddress) uncertain.add("pickupAddress");
  const dropoffAddress = text(r.dropoffAddress);
  if (!dropoffAddress) uncertain.add("dropoffAddress");

  const bounded = (n: number | undefined, min: number, max: number, field: DraftField) => {
    if (n === undefined) return null;
    if (n < min || n > max) {
      uncertain.add(field);
      return null;
    }
    return n;
  };
  const passengers = bounded(r.passengers, 1, 8, "passengers");
  const luggage = bounded(r.luggage, 0, 12, "luggage");

  let flightNumber: string | null = null;
  const flightRaw = text(r.flightNumber)?.toUpperCase();
  if (flightRaw) {
    const m = FLIGHT.exec(flightRaw);
    if (m) flightNumber = `${m[1]} ${m[2]}`;
    else uncertain.add("flightNumber");
  }

  const options: Partial<Record<OptionKind, number>> = {};
  const add = (k: OptionKind) => (options[k] = (options[k] ?? 0) + 1);
  for (const k of r.options ?? []) if (!options[k]) add(k);
  const optionChoices: OptionKind[][] = [];
  for (const age of r.childAges ?? []) {
    const c = childSeatCandidates(age);
    if (c.length === 1) add(c[0]!);
    else if (c.length > 1) {
      optionChoices.push(c);
      uncertain.add("options");
    }
  }

  let vehicleCategory: VehicleCategory;
  if (r.vehicleCategory) vehicleCategory = r.vehicleCategory;
  else {
    vehicleCategory = suggestVehicle(passengers, luggage);
    if (vehicleCategory === "van") uncertain.add("vehicleCategory");
  }

  let clientPhone: string | null = null;
  const phoneRaw = text(r.clientPhone);
  if (phoneRaw) {
    clientPhone = normalizePhone(phoneRaw);
    if (!clientPhone) uncertain.add("clientPhone");
  }

  return {
    isRideRequest: true,
    pickupAt,
    pickupAddress,
    dropoffAddress,
    passengers,
    luggage,
    flightNumber,
    trainNumber: text(r.trainNumber),
    options,
    optionChoices,
    vehicleCategory,
    clientName: text(r.clientName),
    clientPhone,
    notes: text(r.notes)?.slice(0, 500) ?? null,
    uncertain: [...uncertain],
  };
}
