"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { isClientSpace, spaceQuery, type AuthSpace } from "@/lib/auth-space";
import { signUpAction } from "./actions";

export function SignUpForm({ space = null, invitation }: { space?: AuthSpace | null; invitation?: string } = {}) {
  const [state, action] = useActionState(signUpAction, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      {space && <input type="hidden" name="espace" value={space} />}
      {invitation && <input type="hidden" name="invitation" value={invitation} />}
      <Field label="Prénom et nom" name="name" autoComplete="name" required minLength={2} maxLength={80} />
      <Field label="E-mail" name="email" type="email" inputMode="email" autoComplete="email" required />
      <Field label="Mot de passe" name="password" type="password" autoComplete="new-password" required minLength={10} hint="10 caractères au moins." />
      <FormMessage state={state} />
      <SubmitButton pending="Création du compte…">Créer mon compte</SubmitButton>
      <p className="text-center text-sm text-muted">
        Déjà un compte ?{" "}
        <Link href={`/connexion${spaceQuery(space)}`} className="font-semibold text-brand underline">
          {isClientSpace(space) ? "Connectez-vous" : "Connecte-toi"}
        </Link>
      </p>
    </form>
  );
}
