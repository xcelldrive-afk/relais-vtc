"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { isClientSpace, spaceQuery, type AuthSpace } from "@/lib/auth-space";
import { signInAction } from "./actions";

export function SignInForm({ space = null }: { space?: AuthSpace | null } = {}) {
  const client = isClientSpace(space);
  const [state, action] = useActionState(signInAction, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      {space && <input type="hidden" name="espace" value={space} />}
      <Field label="E-mail" name="email" type="email" inputMode="email" autoComplete="email" required />
      <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" required />
      <FormMessage state={state} />
      <SubmitButton pending="Connexion…">Me connecter</SubmitButton>
      {space !== "admin" && <p className="text-center text-sm text-muted">
        Pas encore de compte ?{" "}
        <Link href={`/inscription${spaceQuery(space)}`} className="font-semibold text-brand underline">
          {client ? "Créez votre compte" : "Crée ton compte"}
        </Link>
      </p>}
    </form>
  );
}
