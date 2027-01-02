"use client";

import { CITIES, cityBySlug, DEPARTMENTS, departmentByCode, MAX_CITIES, placeSlug } from "@relais/shared";
import { useActionState, useState } from "react";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { group } from "@/components/ui";
import { saveTerritoriesAction } from "./actions";

const input = "min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand";

/** Un département, puis les villes où le chauffeur prend des clients : celles du département d'abord, les autres par recherche. */
export function TerritoriesForm({ department: initial, cities, home }: { department: string | null; cities: string[]; home: string | null }) {
  const [state, action] = useActionState(saveTerritoriesAction, null);
  const homeCity = home ? cityBySlug(placeSlug(home)) : null;
  const [department, setDepartment] = useState(initial ?? homeCity?.department ?? "");
  const [chosen, setChosen] = useState<string[]>(cities);
  const [search, setSearch] = useState("");
  const q = placeSlug(search);
  const listed = CITIES.filter((c) => c.slug !== homeCity?.slug && (chosen.includes(c.slug) || (q ? c.slug.includes(q) : c.department === department))).slice(0, 24);
  const full = chosen.length >= MAX_CITIES;
  const toggle = (slug: string) => setChosen((list) => (list.includes(slug) ? list.filter((c) => c !== slug) : full ? list : [...list, slug]));
  return (
    <form action={action} {...keepInput} className="grid gap-6">
      <label className="grid gap-1.5">
        <span className="font-medium">Ton département</span>
        <select name="department" required value={department} onChange={(e) => setDepartment(e.target.value)} className={input}>
          <option value="">Choisir…</option>
          {DEPARTMENTS.map((d) => <option key={d.code} value={d.code}>{d.code} {d.name}</option>)}
        </select>
      </label>
      <fieldset className="grid gap-3">
        <legend className="mb-3 font-medium">Villes où tu prends des clients</legend>
        <p className="text-sm text-muted">{home ? <>Tu apparais déjà à <strong className="text-ink">{home}</strong>. </> : null}Ajoute jusqu&apos;à {MAX_CITIES} villes, seulement si tu peux vraiment y aller.</p>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Chercher une autre ville" aria-label="Chercher une autre ville" className={input} />
        {listed.length === 0 ? <p className="text-sm text-muted">{q ? "Cette ville n'est pas encore dans l'annuaire." : department ? "Pas d'autre grande ville dans ce département. Cherche une ville voisine." : "Choisis d'abord ton département."}</p> : (
          <div className={group}>
            {listed.map((c) => (
              <label key={c.slug} className="flex min-h-12 cursor-pointer items-center gap-3 px-4 hover:bg-sunken has-[:disabled]:cursor-default has-[:disabled]:opacity-50">
                <input type="checkbox" checked={chosen.includes(c.slug)} disabled={full && !chosen.includes(c.slug)} onChange={() => toggle(c.slug)} className="size-5" />
                <span className="flex-1">{c.name}</span>
                {c.department !== department && <span className="text-sm text-muted">{departmentByCode(c.department)?.name}</span>}
              </label>
            ))}
          </div>
        )}
        {chosen.map((c) => <input key={c} type="hidden" name="cities" value={c} />)}
        <p aria-live="polite" className="text-sm text-muted">{chosen.length} sur {MAX_CITIES}{chosen.length > 0 && ` : ${chosen.map((c) => cityBySlug(c)?.name).filter(Boolean).join(", ")}`}</p>
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton>
    </form>
  );
}
