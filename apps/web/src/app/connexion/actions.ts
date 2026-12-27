"use server";

import { redirect } from "next/navigation";
import { authFormErrorCode } from "@/lib/auth-form-request";
import { authErrorMessage } from "@/lib/auth-messages";
import { field, type FormState } from "@/lib/form-state";
import { getAuth } from "@/lib/neon-auth";
import { authSpace, isClientSpace, spaceHome, spaceQuery } from "@/lib/auth-space";
import { hasFullApp } from "@/lib/pilot-config";
import { mayEnter } from "@/lib/driver-invites";
import { PRIVATE_NOTICE } from "@/lib/private-access";

export async function signInAction(_prev: FormState, form: FormData): Promise<FormState> {
  // Simple page d'arrivée : le rôle est vérifié par chaque espace lui-même.
  const space = authSpace(field(form, "espace"), hasFullApp(process.env));
  const email = field(form, "email").toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  if (!(await mayEnter(email))) return { error: PRIVATE_NOTICE };
  const code = await authFormErrorCode(() => getAuth().signIn.email({ email, password }),hasFullApp(process.env)?"signin":undefined);
  if (code) {
    if (authErrorMessage(code) === authErrorMessage("EMAIL_NOT_VERIFIED")) {
      redirect(`/inscription/code?email=${encodeURIComponent(email)}${hasFullApp(process.env) ? "&envoi=reprendre" : ""}${isClientSpace(space) ? spaceQuery(space, false) : ""}`);
    }
    return { error: authErrorMessage(code, isClientSpace(space)) };
  }
  redirect(spaceHome(space, "/espace"));
}
