"use client";

import { useActionState } from "react";
import { Field, FormMessage, keepInput, SubmitButton } from "@/components/form";
import { cancelOrderAction, externalAction, offerOneAction, widenAction } from "../actions";

const Id = ({ id }: { id: string }) => <input type="hidden" name="orderId" value={id} />;

export function OfferForms({ id, drivers }: { id: string; drivers: { slug: string; company: string }[] }) {
  const [wide, widen] = useActionState(widenAction, null), [one, offerOne] = useActionState(offerOneAction, null);
  return <div className="grid gap-5">
    <form action={widen} className="grid gap-3"><Id id={id} /><FormMessage state={wide} /><SubmitButton pending="Recherche…">Proposer à des chauffeurs plus loin</SubmitButton></form>
    {drivers.length > 0 && <form action={offerOne} className="grid gap-3"><Id id={id} />
      <label className="grid gap-1.5 text-sm font-medium">Ou à un chauffeur précis<select name="slug" defaultValue="" className="min-h-12 w-full rounded-xl border border-line bg-raised px-3 text-base"><option value="" disabled>Choisir un chauffeur</option>{drivers.map((d) => <option key={d.slug} value={d.slug}>{d.company}</option>)}</select></label>
      <FormMessage state={one} /><SubmitButton pending="Envoi…">Lui proposer</SubmitButton></form>}
  </div>;
}

export function ExternalForm({ id, known }: { id: string; known?: { company: string; phone: string; vehicle: string; plate?: string | null } | null }) {
  const [state, action] = useActionState(externalAction, null);
  return <form action={action} {...keepInput} className="grid gap-4"><Id id={id} />
    <Field label="Société ou nom du chauffeur" name="company" required maxLength={80} defaultValue={known?.company} />
    <Field label="Téléphone" name="phone" type="tel" required maxLength={30} defaultValue={known?.phone} hint="Le client pourra l’appeler." />
    <Field label="Voiture" name="vehicle" required maxLength={80} defaultValue={known?.vehicle} hint="Marque, modèle et couleur." />
    <Field label="Plaque (conseillé)" name="plate" maxLength={15} defaultValue={known?.plate ?? ""} />
    <label className="flex min-h-12 items-start gap-3 py-2 text-sm"><input type="checkbox" name="checked" value="oui" required className="mt-0.5 size-5 shrink-0 accent-brand" />J’ai vérifié sa carte professionnelle VTC, son inscription au registre et son assurance.</label>
    <FormMessage state={state} /><SubmitButton pending="Enregistrement…">{known ? "Mettre à jour" : "Attribuer à ce chauffeur"}</SubmitButton></form>;
}

export function CancelForm({ id }: { id: string }) {
  const [state, action] = useActionState(cancelOrderAction, null);
  return <form action={action} className="grid gap-3"><Id id={id} />
    <p className="text-sm text-muted">En dernier recours. Le client avait une confirmation : appelle-le d’abord.</p>
    <label className="flex min-h-12 items-center gap-3 text-sm"><input type="checkbox" name="confirm" value="oui" className="size-5 accent-brand" />Je confirme l’annulation.</label>
    <FormMessage state={state} /><SubmitButton pending="Annulation…">Annuler la course</SubmitButton></form>;
}
