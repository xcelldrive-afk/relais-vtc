"use client";

import { computeSplit, formatEuros, PLATFORM_FEE_BP } from "@relais/shared";
import { useActionState, useEffect, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import type { Colleague } from "@/lib/sharing/shares";
import { searchColleaguesAction, shareAction } from "./actions";

export function ShareForm({ bookingId, totalCents, defaultCommission, recent = [] }: {
  bookingId: string; totalCents: number; defaultCommission: number; recent?: (Colleague & { rides: number; reliability?: string })[];
}) {
  const [state, action] = useActionState(shareAction, null);
  const [target, setTarget] = useState<"network" | "colleague">("network");
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Colleague[]>([]);
  const [colleague, setColleague] = useState<Colleague | null>(null);
  const [commission, setCommission] = useState(defaultCommission);

  useEffect(() => {
    if (target !== "colleague" || colleague || q.trim().length < 2) {
      setResults([]);
      return;
    }
    let live = true;
    const t = setTimeout(() => searchColleaguesAction(q).then((r) => live && setResults(r)), 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, target, colleague]);

  const split = computeSplit({ totalCents, platformFeeBp: PLATFORM_FEE_BP.share, sharerCommissionBp: commission * 100 });
  const tab = (on: boolean) => `min-h-11 rounded-lg font-semibold ${on ? "bg-raised" : ""}`;

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="bookingId" value={bookingId} />
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="colleagueId" value={colleague?.id ?? ""} />

      <section className="flex flex-col gap-3 rounded-2xl bg-raised p-4">
        <h2 className="font-semibold">À qui ?</h2>
        <div role="group" aria-label="Destinataire" className="grid grid-cols-2 gap-1 rounded-xl bg-sunken p-1">
          <button type="button" aria-pressed={target === "network"} onClick={() => setTarget("network")} className={tab(target === "network")}>
            Tout le réseau
          </button>
          <button type="button" aria-pressed={target === "colleague"} onClick={() => setTarget("colleague")} className={tab(target === "colleague")}>
            Un collègue
          </button>
        </div>
        {target === "network" && <p className="text-sm text-muted">Les chauffeurs vérifiés et équipés la voient. Le premier qui accepte prend la course.</p>}
        {target === "colleague" &&
          (colleague ? (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-soft p-3">
              <span>
                <strong>{colleague.companyName}</strong>
                {colleague.city ? ` · ${colleague.city}` : ""}
              </span>
              <button type="button" onClick={() => setColleague(null)} className="min-h-11 rounded-xl border border-line bg-raised px-3 text-sm font-semibold">
                Changer
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {recent.length > 0 && (
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-semibold text-muted">Tes collègues habituels</p>
                  <div className="flex flex-wrap gap-2">
                    {recent.map((c) => (
                      <button key={c.id} type="button" onClick={() => setColleague(c)}
                        className="min-h-11 rounded-xl border border-line bg-raised px-3 text-left text-sm hover:bg-sunken">
                        <span className="font-semibold">{c.companyName}</span>
                        <span className="text-muted"> · {c.rides} course{c.rides > 1 ? "s" : ""} ensemble</span>
                        {c.reliability && <span className="block text-xs text-muted">{c.reliability}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <label htmlFor="colleague-search" className="text-sm font-semibold text-muted">
                Nom, société ou ville
              </label>
              <input
                id="colleague-search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                autoComplete="off"
                className="min-h-11 rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand"
              />
              {results.length > 0 && (
                <ul className="flex flex-col overflow-hidden rounded-xl border border-line">
                  {results.map((c) => (
                    <li key={c.id}>
                      <button type="button" onClick={() => setColleague(c)} className="flex min-h-11 w-full flex-col items-start px-3 py-2 text-left hover:bg-sunken">
                        <span className="font-semibold">{c.companyName}</span>
                        <span className="text-sm text-muted">
                          {c.displayName}
                          {c.city ? ` · ${c.city}` : ""}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {q.trim().length >= 2 && results.length === 0 && <p className="text-sm text-muted">Aucun collègue vérifié trouvé.</p>}
            </div>
          ))}
      </section>

      <section className="flex flex-col gap-3 rounded-2xl bg-raised p-4">
        <label htmlFor="commission" className="flex items-center justify-between font-semibold">
          Ta commission
          <span className="font-display text-xl tabular-nums">{commission} %</span>
        </label>
        <input id="commission" name="commission" type="range" min={5} max={20} step={1} value={commission} onChange={(e) => setCommission(Number(e.target.value))} className="h-11 accent-brand" />
        <dl className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-sunken p-2">
            <dt className="text-xs text-muted">Pour toi</dt>
            <dd className="font-semibold tabular-nums">{formatEuros(split.sharerCents)}</dd>
          </div>
          <div className="rounded-xl bg-brand-soft p-2">
            <dt className="text-xs text-muted">Pour ton collègue</dt>
            <dd className="font-bold tabular-nums">{formatEuros(split.driverCents)}</dd>
          </div>
          <div className="rounded-xl bg-sunken p-2">
            <dt className="text-xs text-muted">Frais</dt>
            <dd className="font-semibold tabular-nums">{formatEuros(split.stripeCents + split.platformCents)}</dd>
          </div>
        </dl>
        <p className="text-sm text-muted">Sur un prix client de {formatEuros(totalCents)}. Le client reste le tien.</p>
      </section>

      <FormMessage state={state} />
      <SubmitButton pending="Partage…">Partager la course</SubmitButton>
    </form>
  );
}
