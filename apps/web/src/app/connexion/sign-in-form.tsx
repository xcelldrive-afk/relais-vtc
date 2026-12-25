"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { signInAction } from "./actions";

export function SignInForm({ passenger = false, admin = false }: { passenger?: boolean; admin?: boolean } = {}) {
  const [state, action] = useActionState(signInAction, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      {passenger && <input type="hidden" name="espace" value="passager" />}
      {admin && <input type="hidden" name="espace" value="admin" />}
      <Field label="E-mail" name="email" type="email" inputMode="email" autoComplete="email" required />
      <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" required />
      <FormMessage state={state} />
      <SubmitButton pending="Connexion…">Me connecter</SubmitButton>
      {!admin && <p className="text-center text-sm text-muted">
        Pas encore de compte ?{" "}
        <Link href={passenger ? "/inscription?espace=passager" : "/inscription"} className="font-semibold text-brand underline">
          Crée ton compte
        </Link>
      </p>}
    </form>
  );
}
