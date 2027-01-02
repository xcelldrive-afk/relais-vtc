"use client";

import { useActionState, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { reviewAction } from "./actions";

/** Avis du client après la course : note de 1 à 5, commentaire et nom affiché facultatifs. */
export function ReviewForm({ token, driver }: { token: string; driver: string }) {
  const [state, action] = useActionState(reviewAction.bind(null, token), null);
  const [rating, setRating] = useState(0);
  const input = "rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft";
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <h2 className="font-display text-lg font-bold">Votre avis sur {driver}</h2>
      <fieldset>
        <legend className="mb-2 text-sm text-muted">Votre note</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer">
              <input type="radio" name="rating" value={n} className="sr-only" onChange={() => setRating(n)} required />
              <span aria-hidden="true" className={`grid h-12 w-12 place-items-center rounded-xl border text-2xl ${n <= rating ? "border-accent bg-accent-soft" : "border-line"}`}>★</span>
              <span className="sr-only">{n} sur 5</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm text-muted">Commentaire (facultatif)</span>
        <textarea name="comment" rows={3} maxLength={500} className={input} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm text-muted">Nom affiché avec votre avis (facultatif, par exemple « Mme D. »)</span>
        <input name="name" maxLength={40} className={`min-h-11 ${input}`} />
      </label>
      <p className="text-xs text-muted">
        Votre avis est vérifié : seuls les clients ayant fait la course peuvent noter, une seule fois. Il peut être publié sur la page du chauffeur, avec votre note,
        votre commentaire, le nom choisi et la date.
      </p>
      <FormMessage state={state} />
      <SubmitButton pending="Envoi…">Envoyer mon avis</SubmitButton>
    </form>
  );
}
