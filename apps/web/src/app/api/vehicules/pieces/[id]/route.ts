import {getCurrentUser} from "@/lib/auth";
import {vehicleDocumentStorageEnabled,vehicleDocumentDownload} from "@/lib/drivers/vehicle-documents";
export const dynamic="force-dynamic";
const headers={"cache-control":"private, no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer"};
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 if(!vehicleDocumentStorageEnabled())return new Response("Pièce introuvable.",{status:404,headers});
 const user=await getCurrentUser();if(!user)return new Response("Connexion requise.",{status:401,headers});
 const doc=await vehicleDocumentDownload(user.id,(await params).id).catch(()=>null);if(!doc)return new Response("Pièce introuvable.",{status:404,headers});
 return new Response(new Uint8Array(doc.bytes),{headers:{...headers,"content-type":"application/octet-stream","content-disposition":`attachment; filename="justificatif-vehicule.${doc.ext}"`}});
}
