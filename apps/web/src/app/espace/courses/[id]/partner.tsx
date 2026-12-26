"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { setBookingPartnerAction } from "./partner-actions";

type Choice = { id: string; name: string; commissionBp: number };
const pct = (bp: number) => `${String(bp / 100).replace(".", ",")} %`;

/** « Apporté par » : le détenteur rattache la course à un partenaire tant qu'elle n'est pas close. */
export function BookingPartner({ bookingId, current, choices, closed }: {
  bookingId: string; current: Choice | null; choices: Choice[]; closed: boolean;
}) {
  const [state, action] = useActionState(setBookingPartnerAction.bind(null, bookingId), null);
  if (closed || (choices.length === 0 && !current)) {
    if (!current) return null;
    return (
      <p className="rounded-2xl border border-line bg-raised p-4 text-sm">
        Apportée par <strong>{current.name}</strong> · commission {pct(current.commissionBp)}
      </p>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-4">
      <label htmlFor="partnerId" className="font-semibold">Apportée par</label>
      <select id="partnerId" name="partnerId" defaultValue={current?.id ?? ""}
        className="min-h-11 rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft">
        <option value="">Aucun partenaire</option>
        {current && !choices.some((c) => c.id === current.id) && <option value={current.id}>{current.name} ({pct(current.commissionBp)})</option>}
        {choices.map((c) => (
          <option key={c.id} value={c.id}>{c.name} ({pct(c.commissionBp)})</option>
        ))}
      </select>
      <p className="text-xs text-muted">
        La commission est figée au moment où tu rattaches la course. <Link href="/espace/partenaires" className="underline">Mes partenaires</Link>
      </p>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton>
    </form>
  );
}
