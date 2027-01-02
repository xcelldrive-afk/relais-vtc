"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/form";
import { btn } from "@/components/ui";
import { decideIntroAction } from "./actions";

export function DecideForm({ driverId, text, online = false }: { driverId: string; text: string; online?: boolean }) {
  const [state, action, pending] = useActionState(decideIntroAction.bind(null, driverId, text), null);
  return (
    <form action={action} className="grid gap-3 border-t border-hairline pt-4">
      {!online && <button type="submit" name="choix" value="publier" disabled={pending} className={btn.primary}>Publier</button>}
      <details>
        <summary className="min-h-11 w-fit cursor-pointer content-center font-medium text-muted">{online ? "Retirer ce texte" : "Demander une correction"}</summary>
        <div className="grid gap-3 pt-2">
          <label className="grid gap-1.5"><span className="text-sm font-medium text-muted">Ce que le chauffeur doit corriger</span>
            <textarea name="reason" rows={2} maxLength={300} className="w-full rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" /></label>
          <button type="submit" name="choix" value="corriger" disabled={pending} className={btn.secondary}>{online ? "Retirer et prévenir" : "Renvoyer au chauffeur"}</button>
        </div>
      </details>
      <FormMessage state={state} />
    </form>
  );
}
