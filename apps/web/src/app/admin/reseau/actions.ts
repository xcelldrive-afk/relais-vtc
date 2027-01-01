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
