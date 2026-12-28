"use client";

import Link from "next/link";
import { useActionState } from "react";
import { DEPARTMENTS, OPTION_LABELS, REGIONS } from "@relais/shared";
import { Field, FormMessage, keepInput, SubmitButton } from "@/components/form";
import { btn } from "@/components/ui";
import type { OrderSettings, ZoneRow } from "@/lib/orders/admin";
import { ORDER_OPTIONS } from "@/lib/orders/pricing";
import { saveSettingsAction, saveZoneAction } from "./actions";

const euros = (c: number | undefined) => (c === undefined ? "" : (c / 100).toFixed(2).replace(".", ","));
const select = "min-h-12 w-full rounded-xl border border-line bg-raised px-3 text-base";

export function ZoneForm({ row, taken }: { row?: ZoneRow; taken: string[] }) {
  const [state, action] = useActionState(saveZoneAction, null);
  const money = (label: string, name: string, c?: number, hint?: string) => <Field label={label} name={name} inputMode="text" maxLength={8} defaultValue={euros(c)} hint={hint} />;
  return (
    <form action={action} {...keepInput} className="grid gap-6">
      {row ? <input type="hidden" name="zone" value={row.zone} /> : <label className="grid gap-1.5 text-sm font-medium">Zone de départ<select name="zone" defaultValue={taken.includes("france") ? "" : "france"} className={select}>
        <option value="" disabled>Choisir une zone</option>
        {!taken.includes("france") && <option value="france">France entière</option>}
        <optgroup label="Régions">{REGIONS.filter((r) => !taken.includes(`region:${r.slug}`)).map((r) => <option key={r.slug} value={`region:${r.slug}`}>{r.name}</option>)}</optgroup>
        <optgroup label="Départements">{DEPARTMENTS.filter((d) => !taken.includes(`dep:${d.code}`)).map((d) => <option key={d.code} value={`dep:${d.code}`}>{d.name} ({d.code})</option>)}</optgroup>
      </select></label>}
      <div className="grid gap-4 sm:grid-cols-2">
        {money("Prise en charge (€)", "base", row?.base_cents)}
        {money("Prix au kilomètre (€)", "km", row?.per_km_cents)}
        {money("Prix à la minute (€, facultatif)", "min", row?.per_min_cents || undefined)}
        {money("Minimum de course (€)", "minimum", row?.minimum_cents)}
      </div>
      <fieldset className="grid gap-4"><legend className="mb-3 text-lg">Suppléments, en %</legend>
        <div className="grid grid-cols-3 gap-3"><Field label="Nuit" name="night" inputMode="numeric" maxLength={3} defaultValue={String(row?.night_pct ?? "")} /><Field label="De (heure)" name="nightFrom" inputMode="numeric" maxLength={2} defaultValue={String(row?.night_from ?? 20)} /><Field label="À (heure)" name="nightTo" inputMode="numeric" maxLength={2} defaultValue={String(row?.night_to ?? 7)} /></div>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Dimanche et jours fériés" name="sunday" inputMode="numeric" maxLength={3} defaultValue={String(row?.sunday_pct ?? "")} hint="Remplace celui de nuit ces jours-là." /><Field label="Van" name="van" inputMode="numeric" maxLength={3} defaultValue={String(row?.van_pct ?? "")} hint="Dès 5 passagers ou 5 bagages." /></div>
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-3 text-lg">Options (€)</legend>
        <p className="text-sm text-muted sm:col-span-2">0 : offerte. Vide : non proposée. La course ne part alors qu’aux chauffeurs équipés.</p>
        {ORDER_OPTIONS.map((k) => <Field key={k} label={OPTION_LABELS[k]} name={`opt_${k}`} maxLength={7} defaultValue={euros(row?.options[k])} />)}
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer ce tarif</SubmitButton>
      {row && <Link href="/admin/tarifs" className={btn.quiet + " justify-self-center"}>Revenir sans enregistrer</Link>}
    </form>
  );
}

export function SettingsForm({ s, ready }: { s: OrderSettings; ready: boolean }) {
  const [state, action] = useActionState(saveSettingsAction, null);
  const list = (label: string, name: string, value: number, values: number[], unit: string) => <label className="grid gap-1.5 text-sm font-medium">{label}<select name={name} defaultValue={value} className={select}>{[...new Set([...values, value])].sort((a, b) => a - b).map((v) => <option key={v} value={v}>{v} {unit}</option>)}</select></label>;
  return (
    <form action={action} {...keepInput} className="grid gap-5">
      <label className="flex min-h-14 items-center gap-4 rounded-xl border border-line px-4"><input type="checkbox" name="open" value="oui" defaultChecked={s.open} disabled={!ready} className="size-6 accent-brand" /><span><span className="block font-medium">Confirmer les courses tout de suite</span><span className="block text-sm text-muted">{ready ? "Au nom de XCELL, au départ de chaque zone qui a un tarif." : "Saisis d’abord un tarif."}</span></span></label>
      <div className="grid gap-4 sm:grid-cols-3">
        {list("Avec un chauffeur libre proche", "near", s.near_h, [1, 2, 3, 6, 12, 24], "h avant")}
        {list("Sans chauffeur proche", "far", s.far_h, [3, 6, 12, 24, 48, 72], "h avant")}
        {list("« Proche » veut dire", "radius", s.radius_km, [20, 40, 60, 80, 100, 150], "km")}
      </div>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton>
    </form>
  );
}
