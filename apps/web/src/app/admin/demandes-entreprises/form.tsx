"use client";
import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { saveQuote, seeRequest } from "./actions";

export function SeenForm({ org,id }: { org: string; id: string }) {
  const [state,action] = useActionState(seeRequest.bind(null,org,id),null);
  return <form action={action} className="grid gap-2">
    <FormMessage state={state} />
    <SubmitButton pending="Enregistrement…">Marquer comme vue</SubmitButton>
  </form>;
}

export type QuoteDraft = { amount: number; expires: string; version: string };

export function QuoteForm({ org,id,quote }: { org: string; id: string; quote: QuoteDraft | null }) {
  const [state,action] = useActionState(saveQuote.bind(null,org,id,quote?.version ?? null),null);
  return <details className="rounded-lg border border-line p-3">
    <summary className="cursor-pointer font-bold">{quote ? "Modifier le brouillon de devis" : "Préparer un brouillon de devis"}</summary>
    <p className="mt-2 text-sm text-muted">Réservé à l’administration. Le prix n’est pas communiqué à l’entreprise.</p>
    <form action={action} className="mt-3 grid gap-3" key={quote?.version ?? "new"}>
      <label className="grid gap-1 text-sm font-bold">
        Montant total TTC (€)
        <input className="rounded-lg border border-line bg-raised px-3 py-2 font-normal" name="amount"
          inputMode="decimal" required maxLength={9} defaultValue={quote ? (quote.amount/100).toFixed(2).replace(".",",") : ""} />
      </label>
      <label className="grid gap-1 text-sm font-bold">
        Valable jusqu’au (heure de Paris)
        <input className="min-w-0 rounded-lg border border-line bg-raised px-3 py-2 font-normal" name="expires"
          type="datetime-local" required defaultValue={quote?.expires} />
      </label>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer le brouillon</SubmitButton>
    </form>
  </details>;
}
