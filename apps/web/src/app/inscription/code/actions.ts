"use server";

import { redirect } from "next/navigation";
import { authErrorMessage, errorCode } from "@/lib/auth-messages";
import { field, type FormState } from "@/lib/form-state";
import { getAuth } from "@/lib/neon-auth";

// Méthodes du module « code par e-mail » : présentes à l'exécution (doc Neon Auth), mais non typées par le SDK 0.9.
type OtpApi = {
  verifyEmail(a: { email: string; otp: string }): Promise<{ error?: unknown }>;
  sendVerificationOtp(a: { email: string; type: "email-verification" }): Promise<{ error?: unknown }>;
};
const otpApi = () => (getAuth() as unknown as { emailOtp: OtpApi }).emailOtp;

export async function verifyCodeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").toLowerCase();
  const otp = field(form, "code").replace(/\s/g, "");
  if (!/^\d{6}$/.test(otp)) return { error: "Le code fait 6 chiffres." };
  const { error } = await otpApi().verifyEmail({ email, otp });
  if (error) return { error: authErrorMessage(errorCode(error)) };
  redirect("/bienvenue");
}

export async function resendCodeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").toLowerCase();
  const { error } = await otpApi().sendVerificationOtp({ email, type: "email-verification" });
  if (error) return { error: authErrorMessage(errorCode(error)) };
  return { info: `Nouveau code envoyé à ${email}.` };
}
