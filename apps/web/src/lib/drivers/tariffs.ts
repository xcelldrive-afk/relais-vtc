/**
 * Grille de prix et options du chauffeur (app.driver_tariffs, app.driver_options).
 */
import { NO_SURCHARGE, type OptionKind, type SurchargeRule, type Tariff } from "@relais/shared";
import { withUser } from "@/lib/db";
import { eurosToCents } from "@/lib/money-input";

export type DriverPricing = { tariff: Tariff | null; options: Partial<Record<OptionKind, number>> };

export const ALL_OPTIONS: OptionKind[] = ["baby_seat", "child_seat", "booster", "welcome_sign", "waiting", "luggage", "pet"];
/** Options affichées dans « Mes tarifs » (l'attente viendra avec un plan suivant). */
export const EDITABLE_OPTIONS: OptionKind[] = ["baby_seat", "child_seat", "booster", "welcome_sign", "luggage", "pet"];

export class TariffsInputError extends Error {
  constructor(public readonly field: string) {
    super(`Champ invalide : ${field}`);
    this.name = "TariffsInputError";
  }
}

export type TariffsInput = {
  base: string;
  perKm: string;
  perMin: string;
  minimum: string;
  options: Partial<Record<OptionKind, { offered: boolean; price: string }>>;
  /** Pourcentages et heures tels que saisis ; vide = pas de majoration. */
  surcharge?: { nightPct: string; nightFrom: string; nightTo: string; sundayPct: string };
};

export async function getDriverPricing(driverId: string): Promise<DriverPricing> {
  const [tariffRows, optionRows] = await withUser(driverId, (sql) => [
    sql`SELECT base_cents, per_km_cents, per_min_cents, minimum_cents, night_pct, night_from, night_to, sunday_pct FROM app.driver_tariffs WHERE driver_id = ${driverId}`,
    sql`SELECT kind, price_cents FROM app.driver_options WHERE driver_id = ${driverId} AND available`,
  ]);
  const t = (tariffRows as { base_cents: number; per_km_cents: number; per_min_cents: number; minimum_cents: number; night_pct?: number; night_from?: number; night_to?: number; sunday_pct?: number }[])[0];
  const options: Partial<Record<OptionKind, number>> = {};
  for (const o of optionRows as { kind: OptionKind; price_cents: number }[]) options[o.kind] = Number(o.price_cents);
  return {
    tariff: t
      ? { baseCents: Number(t.base_cents), perKmCents: Number(t.per_km_cents), perMinCents: Number(t.per_min_cents), minimumCents: Number(t.minimum_cents),
          surcharge: { nightPct: Number(t.night_pct ?? 0), nightFrom: Number(t.night_from ?? NO_SURCHARGE.nightFrom), nightTo: Number(t.night_to ?? NO_SURCHARGE.nightTo), sundayPct: Number(t.sunday_pct ?? 0) } }
      : null,
    options,
  };
}

function bounded(value: string, field: string, maxEuros: number, required: boolean): number {
  const c = eurosToCents(value);
  if (c === null) {
    if (required) throw new TariffsInputError(field);
    return 0;
  }
  if (Number.isNaN(c) || c > maxEuros * 100) throw new TariffsInputError(field);
  return c;
}

const whole = (value: string, field: string, max: number): number => {
  const v = value.trim().replace(/\s*%$/, "");
  if (v === "") return 0;
  if (!/^\d{1,3}$/.test(v) || Number(v) > max) throw new TariffsInputError(field);
  return Number(v);
};
function parseSurcharge(s: NonNullable<TariffsInput["surcharge"]>): SurchargeRule {
  const r = { nightPct: whole(s.nightPct, "nightPct", 100), nightFrom: whole(s.nightFrom, "nightHours", 23), nightTo: whole(s.nightTo, "nightHours", 23), sundayPct: whole(s.sundayPct, "sundayPct", 100) };
  if (r.nightFrom === r.nightTo) throw new TariffsInputError("nightHours");
  return r;
}

export async function saveDriverPricing(driverId: string, input: TariffsInput): Promise<void> {
  const base = bounded(input.base, "base", 200, true);
  const perKm = bounded(input.perKm, "perKm", 20, true);
  const perMin = bounded(input.perMin, "perMin", 5, false);
  const minimum = bounded(input.minimum, "minimum", 200, false);
  const options = ALL_OPTIONS.map((kind) => {
    const o = input.options[kind];
    const offered = Boolean(o?.offered) && EDITABLE_OPTIONS.includes(kind);
    const price = offered ? bounded(o?.price ?? "", kind, 100, false) : 0;
    return { kind, offered, price };
  });

  const extra = input.surcharge && parseSurcharge(input.surcharge);

  await withUser(driverId, (sql) => [
    sql`INSERT INTO app.driver_tariffs (driver_id, base_cents, per_km_cents, per_min_cents, minimum_cents)
        VALUES (${driverId}, ${base}, ${perKm}, ${perMin}, ${minimum})
        ON CONFLICT (driver_id) DO UPDATE SET base_cents = EXCLUDED.base_cents, per_km_cents = EXCLUDED.per_km_cents,
          per_min_cents = EXCLUDED.per_min_cents, minimum_cents = EXCLUDED.minimum_cents, updated_at = now()`,
    // Sans ces champs dans le formulaire, les majorations déjà réglées ne bougent pas.
    ...(extra ? [sql`UPDATE app.driver_tariffs SET night_pct = ${extra.nightPct}, night_from = ${extra.nightFrom}, night_to = ${extra.nightTo}, sunday_pct = ${extra.sundayPct} WHERE driver_id = ${driverId}`] : []),
    ...options.map(
      (o) => sql`INSERT INTO app.driver_options (driver_id, kind, price_cents, available)
                 VALUES (${driverId}, ${o.kind}, ${o.price}, ${o.offered})
                 ON CONFLICT (driver_id, kind) DO UPDATE SET price_cents = EXCLUDED.price_cents, available = EXCLUDED.available`,
    ),
  ]);
}
