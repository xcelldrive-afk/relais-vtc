"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { normalizePhone, isRidePlatform } from "@relais/shared";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import { field, type FormState } from "@/lib/form-state";
import { PARTNER_KINDS } from "@/lib/partner-kinds";
import { isOperatorStage } from "@/lib/admin-network-operator";
import { isNetworkKind } from "@/lib/admin-network-kinds";
const path="/admin/reseau";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function addNetworkContact(_prev: FormState,form: FormData): Promise<FormState> {
 const admin=await adminIdOrNotFound();
 const kind=field(form,"kind"),name=field(form,"name").replace(/\s+/g," "),city=field(form,"city").replace(/\s+/g," ");
 const contact=field(form,"contact"),email=field(form,"email").toLowerCase(),rawPhone=field(form,"phone"),notes=field(form,"notes");
 const phone=rawPhone?normalizePhone(rawPhone):null;
 if(!isNetworkKind(kind)||name.length<2||name.length>120||city.length<2||city.length>100||contact.length>120||notes.length>1000) return {error:"Vérifie le type, le nom, la ville et la longueur des champs."};
 if(email&&(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return {error:"Adresse e-mail invalide."};
 if(rawPhone&&(!phone||!/^\+[1-9][0-9]{6,14}$/.test(phone)))return {error:"Numéro de téléphone invalide. Indique l’indicatif international si nécessaire."};
 try {
  await withUser(admin,sql=>[sql`SELECT app.admin_add_network_contact(${kind},${name},${contact||null},${email||null},${phone},${city},${notes||null})`]);
 } catch(e) {
  return {error:(e as {code?:string})?.code==="23505"?"Une fiche de ce type existe déjà pour ce nom et cette ville. Recherche-la avant de continuer.":"Ajout non confirmé. Actualise le répertoire avant de réessayer."};
 }
 revalidatePath(path);
 redirect(path+"?kind="+kind);
}
export async function archiveNetworkContact(id:string,archive:boolean,_prev:FormState):Promise<FormState>{
 const admin=await adminIdOrNotFound();
 if(!uuid.test(id)||typeof archive!=="boolean")return {error:"Fiche invalide."};
 try { await withUser(admin,sql=>[sql`SELECT app.admin_archive_network_contact(${id}::uuid,${archive})`]); }
 catch {return {error:"Modification non confirmée. Actualise la page."};}
 revalidatePath(path);
 return {info:archive?"Fiche archivée.":"Fiche restaurée en brouillon."};
}

export async function editNetworkContact(id:string,revision:string,_prev:FormState,form:FormData):Promise<FormState>{
 const admin=await adminIdOrNotFound();
 if(!uuid.test(id)||!uuid.test(revision))return {error:"Fiche invalide. Actualise la page."};
 const name=field(form,"name").replace(/\s+/g," "),city=field(form,"city").replace(/\s+/g," ");
 const contact=field(form,"contact"),email=field(form,"email").toLowerCase(),rawPhone=field(form,"phone"),notes=field(form,"notes");
 const phone=rawPhone?normalizePhone(rawPhone):null;
 if(name.length<2||name.length>120||city.length<2||city.length>100||contact.length>120||notes.length>1000)return {error:"Vérifie le nom, la ville et la longueur des champs."};
 if(email&&(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))return {error:"Adresse e-mail invalide."};
 if(rawPhone&&(!phone||!/^\+[1-9][0-9]{6,14}$/.test(phone)))return {error:"Numéro de téléphone invalide."};
 try{await withUser(admin,sql=>[sql`SELECT app.admin_edit_network_contact(${id}::uuid,${revision}::uuid,${name},${contact||null},${email||null},${phone},${city},${notes||null})`]);}
 catch(e){const code=(e as {code?:string})?.code;return {error:code==="40001"?"La fiche a été modifiée. Actualise-la avant de continuer.":code==="23505"?"Une fiche existe déjà pour ce nom et cette ville.":code==="22023"?"Cette adresse a déjà utilisé un lien. Gère le compte existant plutôt que de changer son adresse.":"Modification non confirmée. Actualise la page."};}
 revalidatePath(path);revalidatePath("/admin/invitations");
 return {info:"Fiche mise à jour."};
}
export async function prepareNetworkDriverInvite(id:string,_prev:FormState):Promise<FormState>{
 const admin=await adminIdOrNotFound();
 if(!uuid.test(id))return {error:"Fiche invalide."};
 try{await withUser(admin,sql=>[sql`SELECT app.admin_prepare_network_driver_invite(${id}::uuid)`]);}
 catch(e){const code=(e as {code?:string})?.code;return {error:code==="22023"?"Vérifie que la fiche est un chauffeur non archivé avec une adresse e-mail, sans compte ni invitation utilisée.":code==="23505"?"Cette adresse dispose déjà d’un lien nominatif. Consulte les invitations.":"Création non confirmée. Consulte les invitations avant de réessayer."};}
 revalidatePath(path);revalidatePath("/admin/invitations");
 redirect("/admin/invitations");
}

const assistanceError=(e:unknown):FormState=>{
 const code=(e as {code?:string})?.code;
 return {error:code==="40001"?"La fiche a changé. Actualise-la.":code==="23505"?"Cette société existe déjà ou est déjà rattachée. Vérifie la liste.":code==="22023"?"Vérifie la fiche et ses conditions. Le nom opérationnel ne peut dépasser 80 caractères, l’e-mail 200.":code==="P0002"?"Société introuvable. Actualise la page.":"Rattachement non confirmé. Actualise la fiche avant de réessayer."};
};
export async function activateNetworkAssistance(id:string,revision:string,_prev:FormState,form:FormData):Promise<FormState>{
 const admin=await adminIdOrNotFound();
 if(!uuid.test(id)||!uuid.test(revision)||field(form,"confirm")!=="on")return {error:"Confirme les conditions de l’assisteur."};
 const rawDays=field(form,"days"),rawMargin=field(form,"margin").replace(",", "."),fees=field(form,"fees");
 if(!/^\d{1,3}$/.test(rawDays)||!/^\d{1,2}(\.\d{1,2})?$/.test(rawMargin)||fees.length>300)return {error:"Saisis le délai de paiement et la marge convenus."};
 const days=Number(rawDays),margin=Math.round(Number(rawMargin)*100);
 if(days<0||days>180||margin<500||margin>2000)return {error:"Délai : 0 à 180 jours ; marge : 5 à 20 %."};
 try{await withUser(admin,sql=>[sql`SELECT app.admin_activate_network_assistance(${id}::uuid,${revision}::uuid,${days}::int,${margin}::int,${fees||null})`]);}
 catch(e){return assistanceError(e);}
 revalidatePath(path);revalidatePath("/admin/assistance");
 return {info:"Société créée et rattachée. Aucune mission ni notification."};
}
export async function linkNetworkAssistance(id:string,revision:string,_prev:FormState,form:FormData):Promise<FormState>{
 const admin=await adminIdOrNotFound();
 const company=field(form,"company");
 if(!uuid.test(id)||!uuid.test(revision)||!uuid.test(company)||field(form,"confirm")!=="on")return {error:"Choisis et confirme la société existante."};
 try{await withUser(admin,sql=>[sql`SELECT app.admin_link_network_assistance(${id}::uuid,${revision}::uuid,${company}::uuid)`]);}
 catch(e){return assistanceError(e);}
 revalidatePath(path);revalidatePath("/admin/assistance");
 return {info:"Société rattachée. Ses conditions et son état restent inchangés."};
}

const referrerError=(e:unknown):FormState=>{
 const code=(e as {code?:string})?.code;
 return {error:code==="40001"?"La fiche a changé. Actualise-la.":code==="23505"?"Cet apporteur existe déjà pour ce chauffeur ou est déjà rattaché.":code==="22023"?"Vérifie la fiche, le chauffeur vérifié et la commission.":code==="P0002"?"Apporteur introuvable pour ce chauffeur.": "Rattachement non confirmé. Actualise la page."};
};
export async function createNetworkReferrer(id:string,revision:string,_prev:FormState,form:FormData):Promise<FormState>{
 const admin=await adminIdOrNotFound();
 const owner=field(form,"owner"),kind=field(form,"partnerKind"),raw=field(form,"commission").replace(",",".");
 if(!uuid.test(id)||!uuid.test(revision)||!uuid.test(owner)||!Object.hasOwn(PARTNER_KINDS,kind)||field(form,"confirm")!=="on"||!/^\d{1,2}(\.\d{1,2})?$/.test(raw))return {error:"Choisis le chauffeur vérifié, le type et confirme la commission."};
 const commission=Math.round(Number(raw)*100);
 if(commission<500||commission>1500)return {error:"Commission : 5 à 15 %."};
 try{await withUser(admin,sql=>[sql`SELECT app.admin_create_network_referrer(${id}::uuid,${revision}::uuid,${owner}::uuid,${kind},${commission}::int)`]);}catch(e){return referrerError(e);}
 revalidatePath(path);revalidatePath("/espace/partenaires");
 return {info:"Apporteur rattaché. Le chauffeur contrôle son activation."};
}
export async function linkNetworkReferrer(id:string,revision:string,_prev:FormState,form:FormData):Promise<FormState>{
 const admin=await adminIdOrNotFound();
 const selected=field(form,"partner").split(":");
 if(!uuid.test(id)||!uuid.test(revision)||selected.length!==2||!uuid.test(selected[0]??"")||!uuid.test(selected[1]??"")||field(form,"confirm")!=="on")return {error:"Choisis et confirme l’apporteur du chauffeur."};
 const [owner,partner]=selected;
 try{await withUser(admin,sql=>[sql`SELECT app.admin_link_network_referrer(${id}::uuid,${revision}::uuid,${owner}::uuid,${partner}::uuid)`]);}catch(e){return referrerError(e);}
 revalidatePath(path);revalidatePath("/espace/partenaires");
 return {info:"Apporteur rattaché ; son état, sa commission et son accès restent inchangés."};
}

export async function setNetworkOperator(id:string,revision:string,_prev:FormState,form:FormData):Promise<FormState>{
 const admin=await adminIdOrNotFound();
 const platform=field(form,"platform"),stage=field(form,"stage");
 if(!uuid.test(id)||!uuid.test(revision)||!isOperatorStage(stage)||(platform!==""&&(!isRidePlatform(platform)||platform==="autre"))||field(form,"confirm")!=="on")return {error:"Choisis une source précise ou aucune, puis confirme le statut commercial."};
 try{await withUser(admin,sql=>[sql`SELECT app.admin_set_network_operator(${id}::uuid,${revision}::uuid,${platform||null},${stage})`]);}
 catch(e){const code=(e as {code?:string})?.code;return {error:code==="40001"?"La fiche a changé. Actualise-la.":code==="22023"?"Source, statut ou fiche invalide.":"Modification non confirmée. Actualise la page."};}
 revalidatePath(path);
 return {info:"Suivi commercial enregistré. Aucun compte externe ni course modifiés."};
}

export async function setNetworkDriver(id:string,revision:string,_prev:FormState,form:FormData):Promise<FormState>{
 const admin=await adminIdOrNotFound();
 const mode=field(form,"mode"),driver=field(form,"driver");
 if(!uuid.test(id)||!uuid.test(revision)||field(form,"confirm")!=="on"||!["link","unlink"].includes(mode)||(mode==="link"&&!uuid.test(driver))||(mode==="unlink"&&driver!==""))return {error:"Choisis le compte exact ou confirme la dissociation."};
 try{await withUser(admin,sql=>[sql`SELECT app.admin_set_network_driver(${id}::uuid,${revision}::uuid,${mode==="link"?driver:null}::uuid)`]);}
 catch(e){const code=(e as {code?:string})?.code;return {error:code==="40001"?"La fiche a changé. Actualise-la.":code==="23505"?"Ce compte est déjà rattaché à une autre fiche.":code==="22023"?"Vérifie le statut, l’adresse et la liaison existante.":"Rattachement non confirmé. Actualise la page."};}
 revalidatePath(path);revalidatePath("/admin/invitations");
 return {info:mode==="link"?"Compte rattaché. Son identité, sa validation et ses droits restent inchangés.":"Compte dissocié de la fiche privée. Le compte reste inchangé."};
}

export async function setNetworkBusiness(id:string,revision:string,_prev:FormState,form:FormData):Promise<FormState>{
 const admin=await adminIdOrNotFound();
 const mode=field(form,"mode"),org=field(form,"org");
 if(!uuid.test(id)||!uuid.test(revision)||field(form,"confirm")!=="on"||!["link","unlink"].includes(mode)||(mode==="link"&&!uuid.test(org))||(mode==="unlink"&&org!==""))return {error:"Choisis l’entreprise exacte ou confirme la dissociation."};
 try{await withUser(admin,sql=>[sql`SELECT app.admin_set_network_business(${id}::uuid,${revision}::uuid,${mode==="link"?org:null}::uuid)`]);}
 catch(e){const code=(e as {code?:string})?.code;return {error:code==="40001"?"La fiche a changé. Actualise-la.":code==="23505"?"Cette entreprise est déjà rattachée à une autre fiche.":code==="P0002"?"Entreprise introuvable. Actualise la page.":code==="22023"?"Vérifie la fiche et sa liaison.":"Modification non confirmée. Actualise la page."};}
 revalidatePath(path);
 return {info:mode==="link"?"Entreprise rattachée. Ses membres et leurs accès restent inchangés.":"Entreprise dissociée de la fiche privée. Ses accès restent inchangés."};
}
