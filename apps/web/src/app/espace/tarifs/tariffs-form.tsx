"use client";

import { OPTION_LABELS, type OptionKind } from "@relais/shared";
import Link from "next/link";
import { useActionState } from "react";
import type { RideContinuation } from "@/lib/bookings/tariff-continuation";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { saveTariffsAction } from "./actions";

type Props = {
  continuation: RideContinuation | null;
  values: { base: string; perKm: string; perMin: string; minimum: string };
  options: { kind: OptionKind; offered: boolean; price: string }[];
  surcharge: { nightPct: string; nightFrom: number; nightTo: number; sundayPct: string };
};

const HOURS = Array.from({ length: 24 }, (_, h) => h);
function Percent({ name, label, value }: { name: string; label: string; value: string }) {
  return (
    <label htmlFor={name} className="flex min-h-12 items-center gap-3">
      <span className="grow font-medium">{label}</span>
      <span className="flex min-h-11 w-28 items-center rounded-xl border border-line px-3 focus-within:border-brand">
        <span className="text-muted">+</span>
        <input id={name} name={name} inputMode="numeric" maxLength={3} defaultValue={value} placeholder="0" className="w-full bg-transparent px-1 outline-none tabular-nums" />
        <span className="text-muted">%</span>
      </span>
    </label>
  );
}
function Hour({ name, label, value }: { name: string; label: string; value: number }) {
  return (
    <label htmlFor={name} className="flex items-center gap-2 text-muted">
      {label}
      <select id={name} name={name} defaultValue={value} className="min-h-11 rounded-xl border border-line bg-raised px-3 text-base text-ink">{HOURS.map((h) => <option key={h} value={h}>{h} h</option>)}</select>
    </label>
  );
}

function Euro({ name, label, value, hint, required }: { name: string; label: string; value: string; hint?: string; required?: boolean }) {
  return (
    <label htmlFor={name} className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-muted">{label}</span>
      <span className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 focus-within:border-brand">
        <input id={name} name={name} inputMode="decimal" required={required} defaultValue={value} placeholder={hint} className="w-full bg-transparent text-base outline-none tabular-nums" />
        <span className="text-muted">€</span>
      </span>
    </label>
  );
}

export function TariffsForm({ values, options, surcharge, continuation }: Props) {
  const [state, action] = useActionState(saveTariffsAction, null);
  return (
    <form {...keepInput} action={action} className="flex flex-col gap-5">
      {continuation && (
        <>
          {Object.entries(continuation).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
          <p className="rounded-2xl bg-brand-soft p-4 text-sm">
            Enregistre tes tarifs pour reprendre ta course. Les montants affichés en gris sont des exemples.
          </p>
        </>
      )}
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <div className="grid gap-5">
      <section className="grid grid-cols-2 gap-3 rounded-2xl border border-line bg-raised p-4">
        <Euro name="base" label="Prise en charge" value={values.base} hint="8" required />
        <Euro name="perKm" label="Prix au km" value={values.perKm} hint="2" required />
        <Euro name="perMin" label="Prix à la minute" value={values.perMin} hint="0" />
        <Euro name="minimum" label="Course minimum" value={values.minimum} hint="25" />
      </section>
      <section className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-4">
        <h2 className="font-display text-lg font-bold">Majorations (facultatif)</h2>
        <p className="text-sm text-muted">En pourcentage de la course, minimum compris, sans les options. L&apos;heure de prise en charge compte. Le dimanche et les jours fériés, seule cette majoration-là compte, même la nuit.</p>
        <div className="border-t border-hairline pt-2">
          <Percent name="nightPct" label="Nuit" value={surcharge.nightPct} />
          <div className="flex flex-wrap gap-x-4 gap-y-2 pb-2"><Hour name="nightFrom" label="De" value={surcharge.nightFrom} /><Hour name="nightTo" label="à" value={surcharge.nightTo} /></div>
        </div>
        <div className="border-t border-hairline pt-2"><Percent name="sundayPct" label="Dimanches et jours fériés" value={surcharge.sundayPct} /></div>
        <p className="text-sm text-muted">Tes clients voient la majoration sur ta page, et dans le prix avant de réserver.</p>
      </section>
      </div>
      <section className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-4">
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
      </div>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">{continuation ? "Enregistrer et reprendre la course" : "Enregistrer mes tarifs"}</SubmitButton>
      {state?.info && (
        <Link href="/espace/courses/nouvelle" className="text-center font-semibold text-brand underline">
          Créer une course
        </Link>
      )}
    </form>
  );
}
