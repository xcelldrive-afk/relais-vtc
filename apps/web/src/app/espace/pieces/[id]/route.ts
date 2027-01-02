/** Télécharge une pièce autorisée, directement depuis le serveur sans URL fournisseur. */
import {getCurrentUser} from "@/lib/auth";
import {documentDownload} from "@/lib/drivers/documents";
export const dynamic="force-dynamic";
const headers={"cache-control":"private, no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer"};
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 const user=await getCurrentUser();
 if(!user)return new Response("Connecte-toi pour ouvrir cette pièce.",{status:401,headers});
 const doc=await documentDownload(user.id,(await params).id).catch(()=>null);
 if(!doc)return new Response("Pièce introuvable.",{status:404,headers});
 return new Response(new Uint8Array(doc.bytes),{headers:{...headers,"content-type":"application/octet-stream","content-disposition":`attachment; filename="justificatif-chauffeur.${doc.ext}"`}});
}
