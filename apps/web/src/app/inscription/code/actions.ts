"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isDriverPilot } from "@/lib/pilot-config";
import { otpApi, sendVerificationCode } from "@/lib/auth-email-otp";
import { authFormErrorCode } from "@/lib/auth-form-request";
import { authErrorMessage } from "@/lib/auth-messages";
import { field, type FormState } from "@/lib/form-state";

export async function verifyCodeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const passenger = isDriverPilot(process.env) && field(form, "espace") === "passager";
  const email = field(form, "email").toLowerCase();
  const otp = field(form, "code").replace(/\s/g, "");
  if (!/^\d{6}$/.test(otp)) return { error: "Le code fait 6 chiffres." };
  const code = await authFormErrorCode(() => otpApi().verifyEmail({ email, otp }));
  if (code) return { error: authErrorMessage(code) };
  if (isDriverPilot(process.env)) {
    // La validation du code ne garantit pas la création d'une session par le fournisseur.
    // Ne jamais ouvrir l'espace d'un autre utilisateur déjà connecté dans ce navigateur.
    const user = await getCurrentUser().catch(() => null);
    if (!user?.emailVerified || user.email.trim().toLowerCase() !== email) {
      redirect(passenger ? "/connexion?verification=ok&espace=passager" : "/connexion?verification=ok");
    }
  }
  redirect(passenger ? "/passager" : "/bienvenue");
}

export async function resendCodeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").toLowerCase();
  const code = await sendVerificationCode(email);
  if (code) return { error: authErrorMessage(code) };
  return { info: `Nouveau code envoyé à ${email}.` };
}
