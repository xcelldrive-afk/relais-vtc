"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { btn } from "@/components/ui";
import { acceptOfferAction } from "./actions";

export function AcceptButton({ shareId }: { shareId: string }) {
  const [state, action] = useActionState(acceptOfferAction, null);
  const router = useRouter();
  // Course prise ou expirée : on ne laisse pas un bouton qui échouera toujours.
  if (state?.gone) return (
    <div className="flex flex-col gap-2">
      <FormMessage state={state} />
      <button type="button" onClick={() => router.refresh()} className={btn.secondary}>Actualiser les offres</button>
    </div>
  );
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="shareId" value={shareId} />
      <FormMessage state={state} />
      <SubmitButton pending="Acceptation…">Accepter</SubmitButton>
    </form>
  );
}
