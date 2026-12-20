"use server";

import { redirect } from "next/navigation";
import { authFormErrorCode } from "@/lib/auth-form-request";
import { authErrorMessage } from "@/lib/auth-messages";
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
  const code = await authFormErrorCode(() => otpApi().verifyEmail({ email, otp }));
  if (code) return { error: authErrorMessage(code) };
  redirect("/bienvenue");
}

export async function resendCodeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").toLowerCase();
  const code = await authFormErrorCode(() => otpApi().sendVerificationOtp({ email, type: "email-verification" }));
  if (code) return { error: authErrorMessage(code) };
  return { info: `Nouveau code envoyé à ${email}.` };
}
