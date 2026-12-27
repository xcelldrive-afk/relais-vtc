"use client";

import { useActionState } from "react";
import { reportDelayAction } from "@/app/espace/courses/[id]/delay-actions";
import { FormMessage, SubmitButton } from "@/components/form";

/** L'horaire trouvé est plus tardif que le rendez-vous : le chauffeur l'enregistre comme retard, après vérification. */
export function TransportDelay({ bookingId, until }: { bookingId: string; until: string }) {
  const [state, action] = useActionState(reportDelayAction.bind(null, bookingId), null);
  return (
    <form action={action} className="mt-3 flex flex-col gap-2">
      <input type="hidden" name="until" value={until} />
      <FormMessage state={state} />
      {!state?.info && <SubmitButton pending="Enregistrement…">Enregistrer ce retard</SubmitButton>}
    </form>
  );
}
