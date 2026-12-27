"use client";

import { useActionState } from "react";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { SHOWCASE_GROUPS } from "@/lib/drivers/showcase-kinds";
import { saveShowcaseAction } from "./actions";

export function ShowcaseForm({ facts }: { facts: string[] }) {
  const [state, action] = useActionState(saveShowcaseAction, null);
  return (
    <form action={action} {...keepInput} className="grid gap-8">
      {SHOWCASE_GROUPS.map((g) => (
        <fieldset key={g.key}>
          <legend className="mb-3 text-lg font-medium">{g.ask}</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(g.items).map(([code, label]) => (
              <label key={code} className="relais-action flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-raised px-4 font-medium hover:bg-sunken has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand">
                <input type="checkbox" name="facts" value={code} defaultChecked={facts.includes(code)} className="size-5 accent-brand" />{label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="grid gap-3"><FormMessage state={state} /><SubmitButton pending="Enregistrement…">Enregistrer ma fiche</SubmitButton></div>
    </form>
  );
}
