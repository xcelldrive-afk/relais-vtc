"use server";

import { redirect } from "next/navigation";
import { OPTION_LABELS, type OptionKind } from "@relais/shared";
import { continueRideHref, parseRideContinuation } from "@/lib/bookings/tariff-continuation";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { EDITABLE_OPTIONS, saveDriverPricing, TariffsInputError, type TariffsInput } from "@/lib/drivers/tariffs";
import { field, type FormState } from "@/lib/form-state";

const MESSAGES: Record<string, string> = {
  base: "Prise en charge : indique un montant entre 0 et 200 €.",
  perKm: "Prix au kilomètre : indique un montant entre 0 et 20 €.",
  perMin: "Prix à la minute : indique un montant entre 0 et 5 €.",
  minimum: "Course minimum : indique un montant entre 0 et 200 €.",
};

export async function saveTariffsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  const options: TariffsInput["options"] = {};
  for (const kind of EDITABLE_OPTIONS) options[kind] = { offered: form.get(`opt_${kind}`) === "on", price: field(form, `price_${kind}`) };
  try {
    await saveDriverPricing(driverId, {
      base: field(form, "base"),
      perKm: field(form, "perKm"),
      perMin: field(form, "perMin"),
      minimum: field(form, "minimum"),
      options,
    });
  } catch (e) {
    if (e instanceof TariffsInputError) {
      const label = OPTION_LABELS[e.field as OptionKind];
      return { error: MESSAGES[e.field] ?? `${label} : indique un prix entre 0 et 100 € (0 = offert).` };
    }
    throw e;
  }
  const continuation = parseRideContinuation({
    suite: field(form, "suite"),
    client: field(form, "client"),
    depuis: field(form, "depuis"),
    type: field(form, "type"),
  });
  if (continuation) redirect(continueRideHref(continuation));
  return { info: "Tarifs enregistrés." };
}
