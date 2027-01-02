"use server";

import { headers } from "next/headers";
import { clientKey, createLimiter } from "@/lib/rate-limit";
import { redirect } from "next/navigation";
import { PRIVATE_NOTICE } from "@/lib/private-access";
import { mayEnter } from "@/lib/driver-invites";
import { getCurrentUser } from "@/lib/auth";
import { authSpace, isClientSpace, spaceHome, spaceQuery } from "@/lib/auth-space";
import { hasFullApp } from "@/lib/pilot-config";
import { otpApi, sendVerificationCode } from "@/lib/auth-email-otp";
import { authFormErrorCode } from "@/lib/auth-form-request";
import { authErrorMessage } from "@/lib/auth-messages";
import { field, type FormState } from "@/lib/form-state";

const validEmail=(email:string)=>email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
async function codeAccess(email:string,formal:boolean):Promise<FormState>{
  if(!validEmail(email))return {error:formal?"Indiquez une adresse e-mail valide.":"Indique une adresse e-mail valide."};
  if(!hasFullApp(process.env))return null;
  try{return await mayEnter(email)?null:{error:PRIVATE_NOTICE};}
  catch{return {error:authErrorMessage("AUTH_UNAVAILABLE",formal)};}
}

export async function verifyCodeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const asked = authSpace(field(form, "espace"), hasFullApp(process.env)), space = isClientSpace(asked) ? asked : null;
  const email = field(form, "email").toLowerCase();
  const otp = field(form, "code").replace(/\s/g, "");
  if (!/^\d{6}$/.test(otp)) return { error: "Le code fait 6 chiffres." };
  const blocked=await codeAccess(email,!!space);
  if(blocked)return blocked;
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

/** Limites de renvoi sur l’application complète, y compris le pilote et l’essai sur invitation. */
const resends = createLimiter({ max: 4, windowMs: 10 * 60_000 }), resendsTo = createLimiter({ max: 3, windowMs: 10 * 60_000 });

export async function resendCodeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").toLowerCase();
  const formal=isClientSpace(authSpace(field(form,"espace"),hasFullApp(process.env)));
  const blocked=await codeAccess(email,formal);
  if(blocked)return blocked;
  if (hasFullApp(process.env) && (!resends(clientKey(await headers())) || !resendsTo(email))) return { error: formal?"Trop de demandes de code. Attendez dix minutes, puis réessayez.":"Trop de demandes de code. Attends dix minutes, puis réessaie." };
  const code = await sendVerificationCode(email);
  if (code) return { error: authErrorMessage(code, isClientSpace(authSpace(field(form, "espace"), hasFullApp(process.env)))) };
  return { info: `Nouveau code envoyé à ${email}.` };
}
