/**
 * Informations de facturation du chauffeur : elles figurent sur ses factures et bons de réservation.
 * Le régime de TVA décide du taux des prochaines factures (une facture émise garde le sien).
 */
import { withUser } from "@/lib/db";

export type BillingField = "address" | "siret" | "vatRegime" | "vatNumber" | "vtcRegistry" | "vehicle" | "plate";

export class BillingInputError extends Error {
  constructor(public readonly field: BillingField) {
    super(`Facturation : ${field}`);
    this.name = "BillingInputError";
  }
}

export type BillingInput = Partial<Record<"address" | "siret" | "vatRegime" | "vatNumber" | "vtcRegistry" | "make" | "model" | "plate", string>>;

export type Billing = {
  address: string | null;
  siret: string | null;
  vatRegime: "franchise" | "assujetti" | null;
  vatNumber: string | null;
  vtcRegistry: string | null;
  make: string | null;
  model: string | null;
  plate: string | null;
};

const clean = (v: string | undefined) => (v ?? "").trim();
const orNull = (v: string) => (v === "" ? null : v);

export function parseBilling(input: BillingInput): Billing {
  const address = clean(input.address).replace(/\s+/g, " ");
  if (address.length < 5 || address.length > 300) throw new BillingInputError("address");
  const siret = clean(input.siret).replace(/\s/g, "");
  if (siret !== "" && !/^[0-9]{14}$/.test(siret)) throw new BillingInputError("siret");
  const vatRegime = clean(input.vatRegime);
  if (vatRegime !== "franchise" && vatRegime !== "assujetti") throw new BillingInputError("vatRegime");
  const vatNumber = clean(input.vatNumber).replace(/\s/g, "").toUpperCase();
  if (vatNumber !== "" && !/^FR[0-9A-Z]{2}[0-9]{9}$/.test(vatNumber)) throw new BillingInputError("vatNumber");
  if (vatRegime === "assujetti" && vatNumber === "") throw new BillingInputError("vatNumber");
  const vtcRegistry = clean(input.vtcRegistry).toUpperCase();
  if (vtcRegistry !== "" && (vtcRegistry.length < 5 || vtcRegistry.length > 40)) throw new BillingInputError("vtcRegistry");
  const make = clean(input.make).slice(0, 40);
  const model = clean(input.model).slice(0, 40);
  const plate = clean(input.plate).toUpperCase().replace(/\s+/g, "-");
  if (plate !== "" && (plate.length < 4 || plate.length > 15)) throw new BillingInputError("plate");
  if ((make === "") !== (model === "") || (plate !== "" && make === "")) throw new BillingInputError("vehicle");
  return {
    address, siret: orNull(siret), vatRegime, vatNumber: orNull(vatNumber), vtcRegistry: orNull(vtcRegistry),
    make: orNull(make), model: orNull(model), plate: orNull(plate),
  };
}

export async function getBilling(driverId: string): Promise<Billing & { complete: boolean }> {
  const [me, vehicles] = await withUser(driverId, (sql) => [
    sql`SELECT billing_address, siret, vat_regime, vat_number, vtc_registry FROM app.drivers WHERE id = ${driverId}`,
    sql`SELECT make, model, plate FROM app.vehicles WHERE driver_id = ${driverId} AND is_active ORDER BY created_at LIMIT 1`,
  ]);
  const r = (me as { billing_address: string | null; siret: string | null; vat_regime: Billing["vatRegime"]; vat_number: string | null; vtc_registry: string | null }[])[0];
  const v = (vehicles as { make: string; model: string; plate: string | null }[])[0];
  const b: Billing = {
    address: r?.billing_address ?? null, siret: r?.siret ?? null, vatRegime: r?.vat_regime ?? null, vatNumber: r?.vat_number ?? null,
    vtcRegistry: r?.vtc_registry ?? null, make: v?.make ?? null, model: v?.model ?? null, plate: v?.plate ?? null,
  };
  const complete = !!(b.address && b.siret && b.vatRegime && (b.vatRegime === "franchise" || b.vatNumber) && b.vtcRegistry && b.plate);
  return { ...b, complete };
}

export async function saveBilling(driverId: string, input: BillingInput): Promise<void> {
  const b = parseBilling(input);
  // Sans champs véhicule dans le formulaire (il se règle dans « Mes véhicules »), la fiche véhicule ne bouge pas.
  const withVehicle = input.make !== undefined || input.model !== undefined || input.plate !== undefined;
  const [, updated] = await withUser(driverId, (sql) => [
    sql`UPDATE app.drivers SET billing_address = ${b.address}, siret = ${b.siret}, vat_regime = ${b.vatRegime},
          vat_number = ${b.vatNumber}, vtc_registry = ${b.vtcRegistry} WHERE id = ${driverId}`,
    ...(withVehicle ? [sql`UPDATE app.vehicles SET make = COALESCE(${b.make}, make), model = COALESCE(${b.model}, model), plate = ${b.plate}
        WHERE id = (SELECT id FROM app.vehicles WHERE driver_id = ${driverId} AND is_active ORDER BY created_at LIMIT 1)
        RETURNING id`] : []),
  ]);
  if (withVehicle && (updated as unknown[]).length === 0 && b.make && b.model) {
    await withUser(driverId, (sql) => [
      sql`INSERT INTO app.vehicles (driver_id, make, model, plate) VALUES (${driverId}, ${b.make}, ${b.model}, ${b.plate})`,
    ]);
  }
}
