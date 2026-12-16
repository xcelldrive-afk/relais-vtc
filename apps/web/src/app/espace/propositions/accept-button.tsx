"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { acceptOfferAction } from "./actions";

export function AcceptButton({ shareId }: { shareId: string }) {
  const [state, action] = useActionState(acceptOfferAction, null);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="shareId" value={shareId} />
      <FormMessage state={state} />
      <SubmitButton pending="Acceptation…">Accepter</SubmitButton>
    </form>
  );
}
