"use client";

import Link from "next/link";
import { useActionState } from "react";
import { formatEuros, formatParis, OPTION_LABELS, type OptionKind } from "@relais/shared";
import { FormMessage, SubmitButton } from "@/components/form";
import { btn, RouteLine } from "@/components/ui";
import type { OrderToTake } from "@/lib/orders/driver";
import { xcellCut } from "@/lib/orders/pricing";
import { declineOrderAction, takeOrderAction } from "./actions";

const VEHICLE: Record<string, string> = { van: "Van", berline: "Berline", premium: "Premium", electrique: "Électrique" };

/** Course déjà confirmée au client : la carte dit ce que le chauffeur touche, puis demande une réponse. */
export function OrderCard({ order: o }: { order: OrderToTake }) {
  const [state, action] = useActionState(takeOrderAction, null), cut = xcellCut(o.totalCents);
  const facts = [VEHICLE[o.vehicle] ?? "Berline", `${o.passengers} passager${o.passengers > 1 ? "s" : ""}`, `${o.luggage} bagage${o.luggage > 1 ? "s" : ""}`, `${Math.round(o.distanceM / 1000)} km`, ...(Object.keys(o.options) as OptionKind[]).map((k) => OPTION_LABELS[k])];
  return (
    <article className="grid gap-5 rounded-2xl border-2 border-brand bg-raised p-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div><p className="text-sm font-medium text-brand">Course XCELL, client confirmé</p><p className="font-display text-2xl font-medium tabular-nums">{formatParis(o.pickupAt)}</p></div>
        <div className="sm:text-right"><p className="text-sm text-muted">Tu gagnes</p><p className="font-display text-3xl font-medium tabular-nums text-brand">{formatEuros(cut.driver)}</p></div>
      </div>
      <RouteLine from={o.pickup} to={o.dropoff} />
      <div className="grid gap-1 border-y border-hairline py-4 text-sm">
        <p>{facts.join(", ")}</p>
        <p className="text-muted">Le client te règle {formatEuros(o.totalCents)}. Commission XCELL : 15 %, soit {formatEuros(cut.xcell)}.</p>
        {o.km !== null && <p className="text-muted">Départ à {o.km < 1 ? "moins d’un kilomètre" : `${o.km} km`} de chez toi, à vol d’oiseau.</p>}
      </div>
      {!o.free && !state?.busy && <p className="rounded-xl bg-accent-soft p-3 text-sm font-medium">Ton agenda n’est pas libre à cette heure, temps de route compris.</p>}
      {state?.gone ? <div className="grid gap-2"><FormMessage state={state} /><Link href="/espace/propositions" className={btn.secondary}>Voir les autres courses</Link></div> : <>
        <form action={action} className="grid gap-2">
          <input type="hidden" name="orderId" value={o.id} />
          <FormMessage state={state} />
          {state?.busy && <input type="hidden" name="force" value="oui" />}
          <SubmitButton pending="Acceptation…">{state?.busy ? "Accepter quand même" : "Accepter la course"}</SubmitButton>
        </form>
        <form action={declineOrderAction} className="grid"><input type="hidden" name="orderId" value={o.id} /><button type="submit" className={btn.quiet + " justify-self-center"}>Refuser</button></form>
      </>}
    </article>
  );
}
