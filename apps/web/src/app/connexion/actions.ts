"use server";

import { redirect } from "next/navigation";
import { authErrorMessage } from "@/lib/auth-messages";
import { field, type FormState } from "@/lib/form-state";
import { getAuth } from "@/lib/neon-auth";

export async function signInAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  const { error } = await getAuth().signIn.email({ email, password });
  if (error) {
    if (authErrorMessage(error.code) === authErrorMessage("EMAIL_NOT_VERIFIED")) {
      redirect(`/inscription/code?email=${encodeURIComponent(email)}`);
    }
    return { error: authErrorMessage(error.code) };
  }
  redirect("/espace");
}
