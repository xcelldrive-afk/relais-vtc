import "server-only";
import {randomBytes,randomUUID,timingSafeEqual} from "node:crypto";
import {withUser} from "@/lib/db";
import {qaPilotEnvironment} from "@/lib/orders/qa-dispatch";
import {PILOT_PRIVATE_BUCKET,PILOT_STORAGE_BRANCH,storageEndpointOrigin} from "@/lib/pilot-config";
import {putObject,getPrivateObject,signedUrl,deleteObject,storageConfigured} from "@/lib/storage";
type Env=Record<string,string|undefined>;
export type StorageProbeResult={status:"blocked"|"passed"|"failed"|"cleanup_unverified";written:boolean;read:boolean;anonymousDenied:boolean;signedRead:boolean;deleted:boolean};
const empty=():StorageProbeResult=>({status:"blocked",written:false,read:false,anonymousDenied:false,signedRead:false,deleted:false});
const equal=(actual:Uint8Array|null,expected:Uint8Array)=>!!actual&&actual.length===expected.length&&timingSafeEqual(actual,expected);
const missing=(error:unknown)=>{
 const e=error as {name?:string;$metadata?:{httpStatusCode?:number}}|null;
 return e?.$metadata?.httpStatusCode===404&&(e?.name==="NoSuchKey"||e?.name==="NotFound");
};
const fetchPrivate=(url:string)=>fetch(url,{method:"GET",cache:"no-store",redirect:"error",credentials:"omit",signal:AbortSignal.timeout(8000)});
async function signedBytes(response:Response,expected:number):Promise<Uint8Array|null>{
 if(response.status!==200||response.headers.get("content-length")!==String(expected)){await response.body?.cancel().catch(()=>{});return null;}
 if(!response.body)return null;
 const reader=response.body.getReader(),out=new Uint8Array(expected);
 let offset=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>expected){await reader.cancel();return null;}out.set(value,offset);offset+=value.length;}return offset===expected?out:null;}
 finally{reader.releaseLock();}
}
/** Une recette explicite du coffre vide pilote : pas de fichiers utilisateur, de clé ni de lien renvoyé. */
export async function runAdminStorageProbe(adminId:string,env:Env=process.env):Promise<StorageProbeResult>{
 const result=empty();
 if(!qaPilotEnvironment(env)||!storageConfigured())return result;
 const origin=storageEndpointOrigin(env.NEON_STORAGE_ENDPOINT);
 if(!origin||!new URL(origin).hostname.startsWith(PILOT_STORAGE_BRANCH+".storage.")||env.NEON_STORAGE_BUCKET!==PILOT_PRIVATE_BUCKET||env.RELAIS_PILOT_STORAGE_BUCKET!==PILOT_PRIVATE_BUCKET)return result;
 try{
  const [rows]=await withUser(adminId,sql=>[sql`SELECT app.is_admin() AS authorized,current_database()='relais_pilote' AS isolated`]);
  const row=Array.isArray(rows)&&rows.length===1?rows[0] as Record<string,unknown>:null;
  if(row?.authorized!==true||row?.isolated!==true)return result;
 }catch{return result;}
 const key="__recette/coffre/"+randomUUID()+".bin",bytes=randomBytes(32);
 const anonymous=origin+"/"+PILOT_PRIVATE_BUCKET+"/"+key;
 try{
  await putObject(key,bytes,"application/octet-stream");result.written=true;
  result.read=equal(await getPrivateObject(key,bytes.length),bytes);
  const publicResponse=await fetchPrivate(anonymous);
  result.anonymousDenied=publicResponse.status===403||publicResponse.status===404;
  await publicResponse.body?.cancel().catch(()=>{});
  const signed=new URL(await signedUrl(key,60));
  if(signed.origin===origin&&signed.pathname===new URL(anonymous).pathname&&signed.protocol==="https:"&&!signed.username&&!signed.password&&!signed.hash&&signed.searchParams.has("X-Amz-Signature")){
   result.signedRead=equal(await signedBytes(await fetchPrivate(signed.href),bytes.length),bytes);
  }
 }catch{/* L'échec reste un résultat privé sans détail du fournisseur. */}
 finally{
  // Même si PUT a perdu sa réponse : ne supprimer que notre UUID généré ici.
  try{
   await deleteObject(key);
   try{await getPrivateObject(key,bytes.length);}catch(error){result.deleted=missing(error);}
  }catch{/* Suppression non confirmée. */}
 }
 result.status=!result.deleted?"cleanup_unverified":result.written&&result.read&&result.anonymousDenied&&result.signedRead?"passed":"failed";
 return result;
}
