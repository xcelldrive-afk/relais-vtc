"use server";
import { normalizePhone } from "@relais/shared";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { authFormErrorCode } from "@/lib/auth-form-request";
import { field,type FormState } from "@/lib/form-state";
import { getAuth } from "@/lib/neon-auth";
import { isPilotPhoneAuthEnabled } from "@/lib/pilot-config";
import { clientKey,createLimiter } from "@/lib/rate-limit";

export type PhoneMode="login"|"attach";
type PhoneState=({phone?:string} & NonNullable<FormState>)|null;
const sendNumber=createLimiter({max:3,windowMs:10*60_000});
const verifyNumber=createLimiter({max:5,windowMs:10*60_000});
const visitor=createLimiter({max:10,windowMs:10*60_000});
type PhoneProvider = {
  sendOtp(input:{phoneNumber:string}):Promise<{error?:unknown}>;
  verify(input:{phoneNumber:string;code:string;updatePhoneNumber:boolean;disableSession:boolean}):Promise<{error?:unknown}>;
};
// @neon/auth expose ces appels de plugin via le proxy, sans les types des méthodes.
function phoneProvider():PhoneProvider {
  const api=(getAuth() as unknown as {phoneNumber?:PhoneProvider}).phoneNumber;
  if(!api||typeof api.sendOtp!=="function"||typeof api.verify!=="function")throw new Error("Plugin téléphone indisponible");
  return api;
}
const hash=(n:string)=>createHash("sha256").update(n).digest("hex");
async function permitted(mode:PhoneMode){
  if(!isPilotPhoneAuthEnabled(process.env))return false;
  const u=await getCurrentUser();
  return mode==="attach" ? Boolean(u?.emailVerified||u?.verifiedPhone) : mode==="login" && !u;
}
export async function requestPhoneOtp(mode:PhoneMode,_previous:PhoneState,form:FormData):Promise<PhoneState>{
  if(!await permitted(mode))return {error:"Connexion SMS indisponible pour cette session ou non activée."};
  const phone=normalizePhone(field(form,"phone"));
  if(!phone)return {error:"Saisissez un numéro de téléphone valide."};
  if(!visitor(clientKey(await headers()))||!sendNumber(hash(phone)))return {error:"Trop de demandes. Réessayez dans quelques minutes."};
  const error=await authFormErrorCode(()=>phoneProvider().sendOtp({phoneNumber:phone}));
  if(error)return {error:"Le code SMS n’a pas pu être demandé. Réessayez dans quelques minutes."};
  return {phone,info:"Demande de code effectuée. Saisissez le code reçu par SMS."};
}
export async function verifyPhoneOtp(mode:PhoneMode,_previous:FormState,form:FormData):Promise<FormState>{
  if(!await permitted(mode))return {error:"Connexion SMS indisponible pour cette session ou non activée."};
  const phone=normalizePhone(field(form,"phone"));
  const code=field(form,"code");
  if(!phone||!/^\d{6}$/.test(code))return {error:"Saisissez le code à six chiffres reçu par SMS."};
  if(!verifyNumber(hash(phone)))return {error:"Trop de tentatives. Demandez un nouveau code plus tard."};
  const error=await authFormErrorCode(()=>phoneProvider().verify({phoneNumber:phone,code,updatePhoneNumber:mode==="attach",disableSession:false}));
  if(error)return {error:"Code incorrect, expiré ou service indisponible. Vérifiez le SMS reçu."};
  // Le fournisseur émet la session ; l'espace passager la reverifie lors de la navigation suivante.
  redirect("/passager");
}
