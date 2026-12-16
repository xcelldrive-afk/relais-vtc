"use client";

import { formatEuros, OPTION_LABELS, quote, type OptionKind } from "@relais/shared";
import { useEffect, useMemo, useState } from "react";
import { AddressField, type Place } from "@/components/address-field";

type Route = { distanceM: number; durationS: number; source: "google" | "estimation" };

const OPTIONS: OptionKind[] = ["baby_seat", "child_seat", "booster", "welcome_sign", "luggage", "pet"];

/** Convertit « 8,50 » ou « 8.5 » en centimes ; vide ou invalide → null. */
function toCents(v: string): number | null {
  const n = Number(v.replace(",", ".").trim());
  return v.trim() !== "" && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

function EuroInput({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-muted">{label}</span>
      <span className="flex min-h-12 items-center rounded-xl border border-line bg-raised px-4 focus-within:border-brand">
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={hint}
          className="w-full bg-transparent text-base outline-none tabular-nums"
        />
        <span className="text-muted">€</span>
      </span>
    </label>
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-muted">{label}</span>
      <div className="flex min-h-12 items-center justify-between rounded-xl border border-line bg-raised">
        <button type="button" aria-label={`Moins de ${label.toLowerCase()}`} onClick={() => onChange(Math.max(min, value - 1))} className="h-12 w-12 text-xl">
          −
        </button>
        <span className="font-semibold tabular-nums" aria-live="polite">{value}</span>
        <button type="button" aria-label={`Plus de ${label.toLowerCase()}`} onClick={() => onChange(Math.min(max, value + 1))} className="h-12 w-12 text-xl">
          +
        </button>
      </div>
    </div>
  );
}

export function Simulator() {
  const [from, setFrom] = useState<Place | null>(null);
  const [to, setTo] = useState<Place | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [passengers, setPassengers] = useState(1);
  const [luggage, setLuggage] = useState(1);

  const [base, setBase] = useState("");
  const [perKm, setPerKm] = useState("");
  const [perMin, setPerMin] = useState("");
  const [minimum, setMinimum] = useState("");
  const [chosen, setChosen] = useState<Partial<Record<OptionKind, boolean>>>({});
  const [prices, setPrices] = useState<Partial<Record<OptionKind, string>>>({});

  useEffect(() => {
    setRoute(null);
    setRouteError(null);
    if (!from || !to) return;
    const ctrl = new AbortController();
    const qs = new URLSearchParams({
      fromLon: String(from.lon), fromLat: String(from.lat), toLon: String(to.lon), toLat: String(to.lat),
    });
    fetch(`/api/trajet?${qs}`, { signal: ctrl.signal })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.erreur ?? "Trajet indisponible");
        setRoute(data as Route);
      })
      .catch((e: Error) => e.name !== "AbortError" && setRouteError(e.message));
    return () => ctrl.abort();
  }, [from, to]);

  const result = useMemo(() => {
    const tariff = {
      baseCents: toCents(base),
      perKmCents: toCents(perKm),
      perMinCents: toCents(perMin) ?? 0,
      minimumCents: toCents(minimum) ?? 0,
    };
    if (!route || tariff.baseCents === null || tariff.perKmCents === null) return null;
    const options: Partial<Record<OptionKind, number>> = {};
    const optionPrices: Partial<Record<OptionKind, number>> = {};
    for (const k of OPTIONS) {
      if (!chosen[k]) continue;
      options[k] = 1;
      optionPrices[k] = toCents(prices[k] ?? "") ?? 0;
    }
    return quote({
      distanceM: route.distanceM,
      durationS: route.durationS,
      tariff: tariff as { baseCents: number; perKmCents: number; perMinCents: number; minimumCents: number },
      options,
      optionPrices,
    });
  }, [route, base, perKm, perMin, minimum, chosen, prices]);

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-6">
        <section className="rounded-2xl border border-hairline bg-raised p-5 md:p-6">
          <h2 className="text-lg font-bold">Le trajet</h2>
          <div className="mt-4 grid gap-4">
            <AddressField label="Départ" value={from} onSelect={setFrom} />
            <AddressField label="Arrivée" value={to} onSelect={setTo} />
            <div className="grid grid-cols-2 gap-4">
              <Stepper label="Passagers" value={passengers} min={1} max={8} onChange={setPassengers} />
              <Stepper label="Bagages" value={luggage} min={0} max={12} onChange={setLuggage} />
            </div>
          </div>
          {routeError && <p className="mt-3 text-sm text-accent">{routeError}</p>}
        </section>

        <section className="rounded-2xl border border-hairline bg-raised p-5 md:p-6">
          <h2 className="text-lg font-bold">Tes tarifs</h2>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <EuroInput label="Prise en charge" value={base} onChange={setBase} />
            <EuroInput label="Prix au kilomètre" value={perKm} onChange={setPerKm} />
            <EuroInput label="Prix à la minute (facultatif)" value={perMin} onChange={setPerMin} />
            <EuroInput label="Tarif minimum (facultatif)" value={minimum} onChange={setMinimum} />
          </div>
        </section>

        <section className="rounded-2xl border border-hairline bg-raised p-5 md:p-6">
          <h2 className="text-lg font-bold">Options demandées par le client</h2>
          <p className="mt-1 text-sm text-muted">Laisse le prix vide ou à 0 pour l&apos;offrir.</p>
          <ul className="mt-4 divide-y divide-hairline">
            {OPTIONS.map((k) => (
              <li key={k} className="flex items-center justify-between gap-4 py-2">
                <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={!!chosen[k]}
                    onChange={(e) => setChosen((c) => ({ ...c, [k]: e.target.checked }))}
                    className="h-5 w-5 accent-[var(--brand)]"
                  />
                  {OPTION_LABELS[k]}
                </label>
                <span className="flex w-28 items-center rounded-lg border border-line px-3 py-2">
                  <input
                    inputMode="decimal"
                    aria-label={`Prix ${OPTION_LABELS[k]}`}
                    value={prices[k] ?? ""}
                    onChange={(e) => setPrices((p) => ({ ...p, [k]: e.target.value }))}
                    disabled={!chosen[k]}
                    className="w-full bg-transparent text-right outline-none tabular-nums disabled:opacity-40"
                  />
                  <span className="ml-1 text-muted">€</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="rounded-2xl bg-ink p-6 text-white">
          <p className="text-sm text-white/70">Prix de la course</p>
          <p className="mt-1 font-display text-5xl font-bold tabular-nums" aria-live="polite">
            {result ? formatEuros(result.totalCents) : "—"}
          </p>
          {route && (
            <p className="mt-2 text-sm text-white/70">
              {(route.distanceM / 1000).toFixed(1).replace(".", ",")} km · {Math.round(route.durationS / 60)} min
              {route.source === "estimation" && " · distance estimée"}
            </p>
          )}
          {result ? (
            <dl className="mt-6 space-y-2 text-[15px]">
              {result.lines.map((l) => (
                <div key={l.label} className="flex justify-between gap-4">
                  <dt className="text-white/80">{l.label}</dt>
                  <dd className="tabular-nums">{l.cents === 0 ? "offert" : formatEuros(l.cents)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-6 text-sm text-white/70">
              {!from || !to ? "Choisis le départ et l'arrivée." : !route ? "Calcul du trajet…" : "Saisis ta prise en charge et ton prix au kilomètre."}
            </p>
          )}
          {route?.source === "estimation" && (
            <p className="mt-6 rounded-lg bg-white/10 p-3 text-xs text-white/80">
              Distance estimée à vol d&apos;oiseau. Le calcul par la route, trafic compris, arrivera avec la clé Google Maps.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
