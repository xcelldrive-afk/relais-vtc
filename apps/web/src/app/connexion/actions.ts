"use server";

import { redirect } from "next/navigation";
import { authFormErrorCode } from "@/lib/auth-form-request";
import { authErrorMessage } from "@/lib/auth-messages";
import { field, type FormState } from "@/lib/form-state";
import { getAuth } from "@/lib/neon-auth";
import { hasFullApp } from "@/lib/pilot-config";

export async function signInAction(_prev: FormState, form: FormData): Promise<FormState> {
  const passenger = hasFullApp(process.env) && field(form, "espace") === "passager";
  // Simple page d'arrivée : le rôle est vérifié par l'espace d'administration lui-même.
  const admin = hasFullApp(process.env) && field(form, "espace") === "admin";
  const email = field(form, "email").toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  const code = await authFormErrorCode(() => getAuth().signIn.email({ email, password }),hasFullApp(process.env)?"signin":undefined);
  if (code) {
    if (authErrorMessage(code) === authErrorMessage("EMAIL_NOT_VERIFIED")) {
      redirect(`/inscription/code?email=${encodeURIComponent(email)}${hasFullApp(process.env) ? "&envoi=reprendre" : ""}${passenger ? "&espace=passager" : ""}`);
    }
    return { error: authErrorMessage(code) };
  }
  redirect(passenger ? "/passager" : admin ? "/admin" : "/espace");
}
