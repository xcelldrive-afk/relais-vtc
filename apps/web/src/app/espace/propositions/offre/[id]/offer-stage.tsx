"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { CountUp } from "@/components/count-up";
import { FormMessage } from "@/components/form";
import { SlideToConfirm } from "@/components/slide-to-confirm";
import { countdown } from "@/lib/sharing/countdown";
import { acceptOfferAction } from "../../actions";

type Props = { shareId: string; netCents: number; expiresAt: string; from: string; pickup: string; dropoff: string; when: string; details: string[]; warning: string | null; vehicle: string | null };
const R = 26, LENGTH = 2 * Math.PI * R;

export function OfferStage(o: Props) {
  const [state, action] = useActionState(acceptOfferAction, null);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const left = now === null ? null : countdown(Date.parse(o.expiresAt), now);
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="font-semibold text-muted">Proposée par {o.from}</p>
          <h1 className="font-display text-2xl font-bold leading-tight">Une course pour toi</h1>
        </div>
        <div className="grid shrink-0 justify-items-center gap-1">
          <svg aria-hidden="true" width="64" height="64" viewBox="0 0 64 64" className="-rotate-90">
            <circle cx="32" cy="32" r={R} fill="none" stroke="var(--border)" strokeWidth="6" />
            <circle cx="32" cy="32" r={R} fill="none" stroke={left?.soon ? "var(--accent)" : "var(--brand)"} strokeWidth="6" strokeLinecap="round"
              strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - (left?.share ?? 1))} />
          </svg>
          <span className="text-sm font-bold tabular-nums">{left?.label ?? "…"}</span>
        </div>
      </div>
      <section className="rounded-3xl bg-deep p-6 text-sand">
        <p className="text-sm font-semibold text-mist">Montant estimé pour toi</p>
        <p className="font-display text-5xl font-bold tabular-nums"><CountUp cents={o.netCents} /></p>
        <p className="mt-1 text-sm text-mist">Frais de plateforme et commission de partage déjà déduits.</p>
      </section>
      <section className="grid gap-4 rounded-3xl border border-line bg-raised p-5">
        <p className="font-display text-xl font-bold">{o.when}</p>
        <div><p className="text-sm text-muted">Départ</p><p className="break-words text-lg font-semibold">{o.pickup}</p></div>
        <div><p className="text-sm text-muted">Arrivée</p><p className="break-words text-lg font-semibold">{o.dropoff}</p></div>
        <p className="text-sm text-muted">{o.details.join(" · ")}</p>
      </section>
      {o.vehicle && <p className="rounded-2xl bg-accent-soft p-4 font-semibold">{o.vehicle}</p>}
      {o.warning && <p className="rounded-2xl bg-accent-soft p-4 font-semibold">{o.warning}</p>}
      <div className="mt-auto grid gap-2">
        <FormMessage state={state} />
        {state?.gone ? null : left?.over ? <p role="status" className="rounded-2xl bg-accent-soft p-4 text-center font-semibold">Cette offre a expiré.</p> : (
          <form action={action}>
            <input type="hidden" name="shareId" value={o.shareId} />
            <SlideToConfirm label="Glisse pour accepter" pendingLabel="Acceptation…" plainLabel="Accepter sans glisser" />
          </form>
        )}
        <Link href="/espace/propositions" className="flex min-h-12 items-center justify-center rounded-2xl border border-line font-semibold">{state?.gone ? "Voir les autres courses" : "Pas maintenant"}</Link>
      </div>
    </>
  );
}
