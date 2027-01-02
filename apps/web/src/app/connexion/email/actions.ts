"use server";
import {createHash} from "node:crypto";
import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {getAuth} from "@/lib/neon-auth";
import {getCurrentUser} from "@/lib/auth";
import {authFormErrorCode} from "@/lib/auth-form-request";
import {field,type FormState} from "@/lib/form-state";
import {hasFullApp,isPilotMagicLinkEnabled} from "@/lib/pilot-config";
import {mayEnter} from "@/lib/driver-invites";
import {PRIVATE_NOTICE} from "@/lib/private-access";
import {clientKey,createLimiter} from "@/lib/rate-limit";
import {authSpace,spaceHome,spaceQuery} from "@/lib/auth-space";
import {siteOrigin} from "@/lib/site-origin";

type EmailState=({email?:string;method?:"code"|"link"} & NonNullable<FormState>)|null;
type VerifyEmailState=({confirmationPending?:boolean;email?:string} & NonNullable<FormState>)|null;
type EmailProvider={
 signIn:{
  magicLink(input:{email:string;callbackURL:string;newUserCallbackURL:string;errorCallbackURL:string}):Promise<{error?:unknown}>;
  emailOtp(input:{email:string;otp:string}):Promise<{error?:unknown}>;
 };
 emailOtp:{sendVerificationOtp(input:{email:string;type:"sign-in"}):Promise<{error?:unknown}>};
};
const provider=()=>getAuth() as unknown as EmailProvider;
const sendEmail=createLimiter({max:3,windowMs:10*60_000});
const verifyEmail=createLimiter({max:5,windowMs:10*60_000});
const visitor=createLimiter({max:12,windowMs:10*60_000});
const verifyVisitor=createLimiter({max:20,windowMs:10*60_000});
// Une nouvelle lecture de session ne consomme ni ne renvoie le code OTP.
const confirmVisitor=createLimiter({max:20,windowMs:10*60_000});
const confirmEmail=createLimiter({max:10,windowMs:10*60_000});
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
function emailValue(form:FormData){
 const email=field(form,"email").toLowerCase();
 return email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email:null;
}
export async function requestEmailLogin(previous:EmailState,form:FormData):Promise<EmailState>{
 if(!hasFullApp(process.env))return {error:"Connexion sans mot de passe indisponible."};
 const email=emailValue(form),method=field(form,"method");
 if(!email||!(method==="code"||method==="link"))return {error:"Saisissez une adresse e-mail valide."};
 // Un code de connexion peut créer un compte : pas d'envoi hors invitation.
 if(!(await mayEnter(email)))return {error:PRIVATE_NOTICE};
 // Un refus temporaire de renvoi ne doit pas masquer la saisie du code déjà demandé.
 // L’état précédent contrôle uniquement l’affichage : la vérification garde ses propres contrôles.
 const retryError=(error:string):EmailState=>method==="code"&&previous?.method==="code"&&previous.email===email
  ?{email,method,error:error+" Si vous avez déjà reçu un code encore valide, vous pouvez le saisir ci-dessous."}
  :{error};
 if(method==="link"&&!isPilotMagicLinkEnabled(process.env))return {error:"Le lien magique n’est pas encore activé. Utilisez le code par e-mail."};
 if(!visitor(clientKey(await headers()))||!sendEmail(hash(email)))return retryError("Trop de demandes. Réessayez dans quelques minutes.");
 const space=authSpace(field(form,"espace"),true);
 let error:string|null;
 if(method==="link"){
  // Aucune redirection fournie par le navigateur n'est utilisée.
  const origin=await siteOrigin().then(async fallback=>{
   const alias=process.env.VERCEL_BRANCH_URL?.trim().toLowerCase();
   const h=await headers();
   return process.env.VERCEL_ENV==="preview"&&alias&&/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.vercel\.app$/.test(alias)&&h.get("host")?.toLowerCase()===alias?`https://${alias}`:fallback;
  }).catch(()=>null);
  if(!origin)return {error:"Adresse du site non vérifiable. Utilisez le code par e-mail."};
  const callbackURL=origin+spaceHome(space,"/espace");
  const errorCallbackURL=origin+"/connexion/email"+(space?spaceQuery(space)+"&":"?")+"erreur=lien";
  error=await authFormErrorCode(()=>provider().signIn.magicLink({email,callbackURL,newUserCallbackURL:callbackURL,errorCallbackURL}),"email-link");
 }else{
  error=await authFormErrorCode(()=>provider().emailOtp.sendVerificationOtp({email,type:"sign-in"}),"email-code-send");
 }
 // Réponse identique si le fournisseur refuse un compte inexistant : ne jamais confirmer son existence.
 if(error&&error.toUpperCase()!=="USER_NOT_FOUND")return retryError(method==="link"?"Impossible de demander le lien pour le moment. Essayez le code par e-mail.":"Impossible de demander le code pour le moment. Réessayez plus tard.");
 return {email,method,info:method==="link"?"Si l’adresse est admissible, un lien de connexion vous sera envoyé. Vérifiez vos e-mails et les indésirables.":"Si l’adresse est admissible, un code de connexion vous sera envoyé. Saisissez-le ci-dessous."};
}
async function sessionMatchesEmail(email:string):Promise<boolean>{
 const user=await getCurrentUser().catch(()=>null);
 return user?.emailVerified===true&&typeof user.email==="string"&&user.email.trim().toLowerCase()===email;
}
export async function verifyEmailLogin(_previous:VerifyEmailState,form:FormData):Promise<VerifyEmailState>{
 if(!hasFullApp(process.env))return {error:"Connexion sans mot de passe indisponible."};
 const email=emailValue(form),otp=field(form,"code");
 if(!email||!/^\d{6}$/.test(otp))return {error:"Vérifiez votre adresse et saisissez le code à six chiffres."};
 if(!(await mayEnter(email)))return {error:PRIVATE_NOTICE};
 if(!verifyVisitor(clientKey(await headers()))||!verifyEmail(hash(email)))return {error:"Trop de tentatives. Demandez un nouveau code dans quelques minutes."};
 const error=await authFormErrorCode(()=>provider().signIn.emailOtp({email,otp}),"email-code-verify");
 if(error)return {error:"Code incorrect, expiré ou service indisponible. Demandez un nouveau code."};
 // Le fournisseur peut accepter le code sans session disponible ou laisser une ancienne session.
 if(!await sessionMatchesEmail(email))return {confirmationPending:true,email,info:"Le code a été accepté. Vérifiez votre session pour continuer, sans saisir un autre code."};
 redirect(spaceHome(authSpace(field(form,"espace"),true),"/espace"));
}

/** Nouvelle requête : après traitement des cookies de la réponse OTP par le navigateur.
 * Ce bouton ne permet que de reprendre une session déjà authentifiée et vérifiée.
 * L'accès à chaque espace reste contrôlé par ses propres règles et la base.
 */
export async function confirmEmailSession(_previous:FormState,form:FormData):Promise<FormState>{
 if(!hasFullApp(process.env))return {error:"Connexion sans mot de passe indisponible."};
 const email=emailValue(form);
 if(!email)return {error:"Vérifiez votre adresse e-mail."};
 if(!(await mayEnter(email)))return {error:PRIVATE_NOTICE};
 if(!confirmVisitor(clientKey(await headers()))||!confirmEmail(hash(email)))return {error:"Trop de vérifications. Réessayez dans quelques minutes."};
 if(!await sessionMatchesEmail(email))return {error:"Votre session n’a pas encore pu être confirmée pour cette adresse. Réessayez la vérification ou revenez à la connexion."};
 redirect(spaceHome(authSpace(field(form,"espace"),true),"/espace"));
}
