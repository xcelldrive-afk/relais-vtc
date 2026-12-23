"use server";

import { redirect } from "next/navigation";
import { authFormErrorCode } from "@/lib/auth-form-request";
import { authErrorMessage } from "@/lib/auth-messages";
import { field, type FormState } from "@/lib/form-state";
import { getAuth } from "@/lib/neon-auth";
import { isDriverPilot } from "@/lib/pilot-config";

export async function signInAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  const code = await authFormErrorCode(() => getAuth().signIn.email({ email, password }));
  if (code) {
    if (authErrorMessage(code) === authErrorMessage("EMAIL_NOT_VERIFIED")) {
      redirect(`/inscription/code?email=${encodeURIComponent(email)}${isDriverPilot(process.env) ? "&envoi=reprendre" : ""}`);
    }
    return { error: authErrorMessage(code) };
  }
  redirect("/espace");
}
