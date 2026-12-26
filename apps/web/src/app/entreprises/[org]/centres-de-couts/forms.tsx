"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { btn } from "@/components/ui";
import { archiveCostCenter, createCostCenter } from "./actions";

export function CostCenterForm({ org }: { org: string }) {
  const [state, action] = useActionState(createCostCenter.bind(null, org), null);
  return <form action={action} className="grid gap-3">
    <label className="grid gap-1">
      Code interne
      <input className="rounded-lg border border-line bg-sunken p-2" name="code" required minLength={2} maxLength={24}
        pattern={"[A-Za-z0-9][A-Za-z0-9_\\-]{1,23}"} placeholder="Ex. OPS-NANTES" />
    </label>
    <p className="text-sm text-muted">Lettres, chiffres, tirets et tirets bas. Le code est enregistré en majuscules.</p>
    <label className="grid gap-1">
      Libellé
      <input className="rounded-lg border border-line bg-sunken p-2" name="label" required minLength={2} maxLength={80}
        placeholder="Ex. Exploitation Nantes" />
    </label>
    <FormMessage state={state} />
    <SubmitButton pending="Création…">Créer le centre</SubmitButton>
  </form>;
}

export function ArchiveCenterForm({ org, id, code }: { org: string; id: string; code: string }) {
  const [state, action, pending] = useActionState(archiveCostCenter.bind(null, org, id), null);
  return <form action={action} className="grid justify-items-start gap-2">
    <FormMessage state={state} />
    <button type="submit" disabled={pending} className={btn.quiet}>{pending ? "Archivage…" : `Archiver ${code}`}</button>
  </form>;
}
