"use client";

import { OPTION_LABELS, type OptionKind } from "@relais/shared";
import Link from "next/link";
import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { saveTariffsAction } from "./actions";

type Props = {
  values: { base: string; perKm: string; perMin: string; minimum: string };
  options: { kind: OptionKind; offered: boolean; price: string }[];
};

function Euro({ name, label, value, hint }: { name: string; label: string; value: string; hint?: string }) {
  return (
    <label htmlFor={name} className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-muted">{label}</span>
      <span className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 focus-within:border-brand">
        <input id={name} name={name} inputMode="decimal" defaultValue={value} placeholder={hint} className="w-full bg-transparent text-base outline-none tabular-nums" />
        <span className="text-muted">€</span>
      </span>
    </label>
  );
}

export function TariffsForm({ values, options }: Props) {
  const [state, action] = useActionState(saveTariffsAction, null);
  return (
    <form action={action} className="flex flex-col gap-5">
      <section className="grid grid-cols-2 gap-3 rounded-2xl bg-raised p-4">
        <Euro name="base" label="Prise en charge" value={values.base} hint="8" />
        <Euro name="perKm" label="Prix au km" value={values.perKm} hint="2" />
        <Euro name="perMin" label="Prix à la minute" value={values.perMin} hint="0" />
        <Euro name="minimum" label="Course minimum" value={values.minimum} hint="25" />
      </section>
      <section className="flex flex-col gap-2 rounded-2xl bg-raised p-4">
        <h2 className="font-display text-lg font-bold">Options</h2>
        <p className="text-sm text-muted">Coche ce que tu proposes. 0 € = offert. Une course avec option n&apos;est proposée qu&apos;aux chauffeurs équipés.</p>
        {options.map((o) => (
          <div key={o.kind} className="flex min-h-12 items-center gap-3 border-t border-hairline pt-2">
            <input id={`opt_${o.kind}`} name={`opt_${o.kind}`} type="checkbox" defaultChecked={o.offered} className="h-6 w-6 accent-brand" />
            <label htmlFor={`opt_${o.kind}`} className="grow font-medium">
              {OPTION_LABELS[o.kind]}
            </label>
            <span className="flex min-h-11 w-28 items-center rounded-xl border border-line px-3">
              <input aria-label={`Prix : ${OPTION_LABELS[o.kind]}`} name={`price_${o.kind}`} inputMode="decimal" defaultValue={o.price} placeholder="0" className="w-full bg-transparent outline-none tabular-nums" />
              <span className="text-muted">€</span>
            </span>
          </div>
        ))}
      </section>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer mes tarifs</SubmitButton>
      {state?.info && (
        <Link href="/espace/courses/nouvelle" className="text-center font-semibold text-brand underline">
          Créer une course
        </Link>
      )}
    </form>
  );
}
