"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { normalizePhone } from "@relais/shared";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import { field, type FormState } from "@/lib/form-state";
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
