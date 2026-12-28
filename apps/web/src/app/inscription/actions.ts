"use server";

import { headers } from "next/headers";
import { clientKey, createLimiter } from "@/lib/rate-limit";
import { redirect } from "next/navigation";
import { sendVerificationCode } from "@/lib/auth-email-otp";
import { authFormErrorCode } from "@/lib/auth-form-request";
import { authErrorMessage, PASSWORD_MIN } from "@/lib/auth-messages";
import { field, type FormState } from "@/lib/form-state";
import { getAuth } from "@/lib/neon-auth";
import { authSpace, isClientSpace, spaceQuery } from "@/lib/auth-space";
import { hasFullApp } from "@/lib/pilot-config";
import { claimInvite, mayEnter } from "@/lib/driver-invites";
import { accountsOpen, PRIVATE_NOTICE } from "@/lib/private-access";

/** Comptes ouverts à tous : cinq créations par visiteur et par dix minutes. */
const newAccounts = createLimiter({ max: 5, windowMs: 10 * 60_000 });

export async function signUpAction(_prev: FormState, form: FormData): Promise<FormState> {
  const space = authSpace(field(form, "espace"), hasFullApp(process.env)), client = isClientSpace(space);
  const name = field(form, "name");
  const email = field(form, "email").toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  if (name.length < 2) return { error: client ? "Indiquez votre prénom et votre nom." : "Indique ton prénom et ton nom." };
  if (!email.includes("@")) return { error: client ? "Indiquez une adresse e-mail valide." : "Indique une adresse e-mail valide." };
  if (password.length < PASSWORD_MIN) return { error: authErrorMessage("PASSWORD_TOO_SHORT", client) };

  // La place est prise en dernier : un formulaire incomplet n'en consomme pas.
  const invitation = field(form, "invitation");
  const claimed = invitation !== "" && hasFullApp(process.env) && (await claimInvite(invitation, email));
  if (!claimed && !(await mayEnter(email, !client))) return { error: invitation ? "Ce lien d’invitation est expiré, coupé ou complet. Demande un nouveau lien." : PRIVATE_NOTICE };

  if (accountsOpen(process.env) && !newAccounts(clientKey(await headers()))) return { error: client ? "Trop de demandes. Réessayez dans quelques minutes." : "Trop de demandes. Réessaie dans quelques minutes." };

  const code = await authFormErrorCode(() => getAuth().signUp.email({ name, email, password }),hasFullApp(process.env)?"signup":undefined);
  if (code) return { error: authErrorMessage(code, client) };
  // Le projet Neon isolé du pilote ne déclenche pas d’e-mail à la création.
  const deliveryError = hasFullApp(process.env) ? await sendVerificationCode(email) : null;
  redirect(`/inscription/code?email=${encodeURIComponent(email)}${deliveryError ? "&envoi=relance" : ""}${client ? spaceQuery(space, false) : ""}`);
}
