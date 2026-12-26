"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { signUpAction } from "./actions";

export function SignUpForm({passenger=false}: {passenger?:boolean}={}) {
  const [state, action] = useActionState(signUpAction, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      {passenger && <input type="hidden" name="espace" value="passager" />}
      <Field label="Prénom et nom" name="name" autoComplete="name" required minLength={2} maxLength={80} />
      <Field label="E-mail" name="email" type="email" inputMode="email" autoComplete="email" required />
      <Field label="Mot de passe" name="password" type="password" autoComplete="new-password" required minLength={10} hint="10 caractères au moins." />
      <FormMessage state={state} />
      <SubmitButton pending="Création du compte…">Créer mon compte</SubmitButton>
      <p className="text-center text-sm text-muted">
        Déjà un compte ?{" "}
        <Link href={passenger ? "/connexion?espace=passager" : "/connexion"} className="font-semibold text-brand underline">
          Connecte-toi
        </Link>
      </p>
    </form>
  );
}
