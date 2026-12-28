"use server";

import { headers } from "next/headers";
import { clientKey, createLimiter } from "@/lib/rate-limit";
import { redirect } from "next/navigation";
import { accountsOpen } from "@/lib/private-access";
import { getCurrentUser } from "@/lib/auth";
import { authSpace, isClientSpace, spaceHome, spaceQuery } from "@/lib/auth-space";
import { hasFullApp } from "@/lib/pilot-config";
import { otpApi, sendVerificationCode } from "@/lib/auth-email-otp";
import { authFormErrorCode } from "@/lib/auth-form-request";
import { authErrorMessage } from "@/lib/auth-messages";
import { field, type FormState } from "@/lib/form-state";

export async function verifyCodeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const asked = authSpace(field(form, "espace"), hasFullApp(process.env)), space = isClientSpace(asked) ? asked : null;
  const email = field(form, "email").toLowerCase();
  const otp = field(form, "code").replace(/\s/g, "");
  if (!/^\d{6}$/.test(otp)) return { error: "Le code fait 6 chiffres." };
  const code = await authFormErrorCode(() => otpApi().verifyEmail({ email, otp }));
  if (code) return { error: authErrorMessage(code, !!space) };
  if (hasFullApp(process.env)) {
    // La validation du code ne garantit pas la création d'une session par le fournisseur.
    // Ne jamais ouvrir l'espace d'un autre utilisateur déjà connecté dans ce navigateur.
    const user = await getCurrentUser().catch(() => null);
    if (!user?.emailVerified || user.email.trim().toLowerCase() !== email) {
      redirect(`/connexion?verification=ok${spaceQuery(space, false)}`);
    }
  }
  redirect(spaceHome(space, "/bienvenue"));
}

/** Comptes ouverts à tous : on ne peut pas remplir la boîte de quelqu'un avec nos codes. */
const resends = createLimiter({ max: 4, windowMs: 10 * 60_000 }), resendsTo = createLimiter({ max: 3, windowMs: 10 * 60_000 });

export async function resendCodeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").toLowerCase();
  if (accountsOpen(process.env) && (!resends(clientKey(await headers())) || !resendsTo(email))) return { error: "Trop de demandes de code. Attends dix minutes, puis réessaie." };
  const code = await sendVerificationCode(email);
  if (code) return { error: authErrorMessage(code, isClientSpace(authSpace(field(form, "espace"), hasFullApp(process.env)))) };
  return { info: `Nouveau code envoyé à ${email}.` };
}
