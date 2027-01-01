"use server";
import {adminIdOrNotFound} from "@/lib/admin-guard";
import {qaPilotEnvironment} from "@/lib/orders/qa-dispatch";
import {runAdminStorageProbe} from "@/lib/admin-storage-probe";
import {createLimiter} from "@/lib/rate-limit";
import {type FormState} from "@/lib/form-state";
const allowProbe=createLimiter({max:2,windowMs:10*60*1000,maxKeys:100});
export async function verifyPilotStorage(_prev:FormState,form:FormData):Promise<FormState>{
 if(!qaPilotEnvironment(process.env))return {error:"Recette indisponible hors pilote isolé."};
 const admin=await adminIdOrNotFound();
 if(form.get("confirm")!=="on")return {error:"Confirme l’essai sur un fichier fictif uniquement."};
 if(!allowProbe(admin))return {error:"Attends dix minutes avant un nouvel essai du coffre."};
 const r=await runAdminStorageProbe(admin);
 if(r.status==="blocked")return {error:"Recette bloquée : isolation ou configuration non confirmée. Aucun fichier envoyé."};
 const checks=[["Écriture",r.written],["Lecture exacte",r.read],["Refus anonyme",r.anonymousDenied],["Lecture signée",r.signedRead],["Suppression vérifiée",r.deleted]].map(([label,ok])=>label+": "+(ok?"OK":"non confirmé")).join(" · ");
 if(r.status==="passed")return {info:"Recette du fichier fictif réussie. "+checks+"."};
 return {error:(r.status==="cleanup_unverified"?"Suppression non confirmée : ne relance pas avant inspection du dossier de recette. ":"Recette incomplète. ")+checks+"."};
}
