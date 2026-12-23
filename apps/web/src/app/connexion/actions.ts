"use server";

import { redirect } from "next/navigation";
import { authFormErrorCode } from "@/lib/auth-form-request";
import { authErrorMessage } from "@/lib/auth-messages";
import { field, type FormState } from "@/lib/form-state";
import { getAuth } from "@/lib/neon-auth";
import { isDriverPilot } from "@/lib/pilot-config";

export async function signInAction(_prev: FormState, form: FormData): Promise<FormState> {
  const passenger = isDriverPilot(process.env) && field(form, "espace") === "passager";
  const email = field(form, "email").toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  const code = await authFormErrorCode(() => getAuth().signIn.email({ email, password }),isDriverPilot(process.env)?"signin":undefined);
  if (code) {
    if (authErrorMessage(code) === authErrorMessage("EMAIL_NOT_VERIFIED")) {
      redirect(`/inscription/code?email=${encodeURIComponent(email)}${isDriverPilot(process.env) ? "&envoi=reprendre" : ""}${passenger ? "&espace=passager" : ""}`);
    }
    return { error: authErrorMessage(code) };
  }
  redirect(passenger ? "/passager" : "/espace");
}
