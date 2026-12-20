"use server";

import { redirect } from "next/navigation";
import { authFormErrorCode } from "@/lib/auth-form-request";
import { authErrorMessage, PASSWORD_MIN } from "@/lib/auth-messages";
import { field, type FormState } from "@/lib/form-state";
import { getAuth } from "@/lib/neon-auth";

export async function signUpAction(_prev: FormState, form: FormData): Promise<FormState> {
  const name = field(form, "name");
  const email = field(form, "email").toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  if (name.length < 2) return { error: "Indique ton prénom et ton nom." };
  if (!email.includes("@")) return { error: "Indique une adresse e-mail valide." };
  if (password.length < PASSWORD_MIN) return { error: authErrorMessage("PASSWORD_TOO_SHORT") };

  const code = await authFormErrorCode(() => getAuth().signUp.email({ name, email, password }));
  if (code) return { error: authErrorMessage(code) };
  redirect(`/inscription/code?email=${encodeURIComponent(email)}`);
}
