"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import type { Profile } from "@/lib/drivers/profile";
import { saveProfileAction } from "./actions";

export function ProfileForm({ values }: { values: Profile }) {
  const [state, action] = useActionState(saveProfileAction, null);
  return (
    <form action={action} className="flex flex-col gap-5">
      <section className="flex flex-col gap-3 rounded-2xl bg-raised p-4">
        <h2 className="font-display text-lg font-bold">Ta société</h2>
        <Field label="Nom affiché" name="companyName" defaultValue={values.companyName} required hint="Il apparaît sur ta page de réservation, tes devis et tes factures." />
        <Field label="Ville" name="city" defaultValue={values.city ?? ""} required />
        <Field label="Téléphone" name="phone" type="tel" inputMode="tel" defaultValue={values.phone ?? ""} autoComplete="tel" hint="Pour tes clients et tes collègues." />
      </section>
      <section className="flex flex-col gap-3 rounded-2xl bg-raised p-4">
        <h2 className="font-display text-lg font-bold">Partage de courses</h2>
        <Field label="Ta commission par défaut (%)" name="commission" defaultValue={values.commission} inputMode="text" required
          hint="Ce que tu gardes quand tu confies une course à un collègue : entre 5 et 20 %. Tu peux la changer à chaque partage." />
      </section>
      <section className="flex flex-col gap-3 rounded-2xl bg-raised p-4">
        <h2 className="font-display text-lg font-bold">Fiche Google</h2>
        <Field label="Lien de ta fiche Google" name="gbpUrl" type="url" defaultValue={values.gbpUrl ?? ""}
          hint="Dans Google Maps, ouvre ta fiche puis « Partager » et copie le lien. Il servira pour tes avis et ta page." />
      </section>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton>
    </form>
  );
}
