"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import type { AuthSpace } from "@/lib/auth-space";
import { resendCodeAction, verifyCodeAction } from "./actions";

export function CodeForm({ email, space = null }: { email: string; space?: AuthSpace | null }) {
  const [state, action] = useActionState(verifyCodeAction, null);
  const [resent, resend] = useActionState(resendCodeAction, null);
  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="email" value={email} />
        {space && <input type="hidden" name="espace" value={space} />}
        <Field label="Code à 6 chiffres" name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} />
        <FormMessage state={state} />
        <SubmitButton pending="Vérification…">Confirmer mon e-mail</SubmitButton>
      </form>
      <form action={resend} className="flex flex-col gap-2">
        <input type="hidden" name="email" value={email} />
        {space && <input type="hidden" name="espace" value={space} />}
        <FormMessage state={resent} />
        <button type="submit" className="min-h-11 rounded-xl border border-line bg-raised px-4 text-sm font-semibold text-ink hover:bg-sunken">
          Renvoyer un code
        </button>
      </form>
    </div>
  );
}
