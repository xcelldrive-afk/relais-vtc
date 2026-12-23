import "server-only";
import {createHash} from "node:crypto";
import {withUser,sqlOwner} from "@/lib/db";
import {isDriverPilot} from "@/lib/pilot-config";
import {storageConfigured,putObject,getPrivateObject} from "@/lib/storage";
import {detectDocType} from "./documents";
import {MAX_DOC_BYTES} from "./document-kinds";
import {vehicleDocumentKinds,vehicleDocumentStates,type VehicleDocumentKind,type VehicleDocumentStatus} from "./vehicle-document-kinds";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sha=(b:Uint8Array)=>createHash("sha256").update(b).digest("hex");
const fail=()=>new Error("Justificatif indisponible");
const extByMime={"application/pdf":"pdf","image/jpeg":"jpg","image/png":"png"} as const;
function extension(mime:unknown){return typeof mime==="string"&&Object.hasOwn(extByMime,mime)?extByMime[mime as keyof typeof extByMime]:null;}
function validKey(key:unknown,driver:unknown,vehicle:unknown,doc:string,ext:string){return typeof driver==="string"&&uuid.test(driver)&&typeof vehicle==="string"&&uuid.test(vehicle)&&typeof key==="string"&&key===`documents-vehicule/${driver}/${vehicle}/${doc}.${ext}`;}
function day(v:unknown){if(v===null||v==="")return null;if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v<"2000-01-01"||v>"2100-12-31")throw fail();const d=new Date(v+"T00:00:00Z");if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v)throw fail();return v;}
export function vehicleDocumentStorageEnabled(){const env=process.env;return isDriverPilot(env)&&env.VERCEL_ENV==="preview"&&env.RELAIS_PILOT_VEHICLE_DOCS==="1"&&Boolean(env.RELAIS_PILOT_STORAGE_BUCKET)&&env.NEON_STORAGE_BUCKET===env.RELAIS_PILOT_STORAGE_BUCKET&&storageConfigured();}
export type VehicleDoc={id:string;vehicleId:string;make:string;model:string;plate:string|null;kind:VehicleDocumentKind;status:VehicleDocumentStatus;expiresOn:string|null;bytes:number;uploadedAt:Date;isCurrent:boolean;reviewedAt:Date|null;reviewNote:string|null};
export async function listVehicleDocuments(user:string,driver:string):Promise<VehicleDoc[]>{
 if(!uuid.test(driver))throw fail();const [rows]=await withUser(user,sql=>[sql`SELECT * FROM app.vehicle_documents_for_driver(${driver}::uuid)`]);
 return rows.map(r=>{const uploadedAt=new Date(r.uploaded_at);if(!uuid.test(r.id)||!uuid.test(r.vehicle_id)||typeof r.make!=="string"||typeof r.model!=="string"||!(typeof r.plate==="string"||r.plate===null)||!Object.hasOwn(vehicleDocumentKinds,r.kind)||!Object.hasOwn(vehicleDocumentStates,r.status)||!Number.isInteger(r.bytes)||r.bytes<1||r.bytes>MAX_DOC_BYTES||!Number.isFinite(uploadedAt.getTime()))throw fail();
  const reviewedAt=r.reviewed_at?new Date(r.reviewed_at):null;if(reviewedAt&&!Number.isFinite(reviewedAt.getTime()))throw fail();
  return {id:r.id,vehicleId:r.vehicle_id,make:r.make,model:r.model,plate:r.plate,kind:r.kind,status:r.status,expiresOn:day(r.expires_on),bytes:r.bytes,uploadedAt,isCurrent:r.is_current===true,reviewedAt,reviewNote:typeof r.review_note==="string"?r.review_note:null};});
}
export async function addVehicleDocument(driver:string,vehicle:string,input:{kind:string;expiresOn:string;bytes:Uint8Array}):Promise<"submitted"|"existing">{
 if(!vehicleDocumentStorageEnabled()||!uuid.test(driver)||!uuid.test(vehicle)||!Object.hasOwn(vehicleDocumentKinds,input.kind)||input.bytes.length<1||input.bytes.length>MAX_DOC_BYTES)throw fail();
 const type=detectDocType(input.bytes),expires=day(input.expiresOn);if(!type)throw fail();const digest=sha(input.bytes);
 const [rows]=await withUser(driver,sql=>[sql`SELECT app.prepare_vehicle_document(${vehicle}::uuid,${input.kind},${digest},${type.mime},${input.bytes.length}::int,${expires}::date) AS data`]);
 const r=rows[0]?.data;if(!r||!uuid.test(r.id)||!validKey(r.key,driver,vehicle,r.id,type.ext)||!Object.hasOwn(vehicleDocumentStates,r.state))throw fail();
 if(r.state!=="uploading")return "existing";
 // Aucune suppression en cas de panne ou confirmation ambiguë : la réservation permet de reprendre exactement ce même objet.
 await putObject(r.key,input.bytes,type.mime);
 const done=await sqlOwner()`SELECT app.complete_vehicle_document(${r.id}::uuid,${driver}::uuid,${vehicle}::uuid,${digest}) AS ok`;
 if(done[0]?.ok!==true)throw fail();return "submitted";
}
export async function vehicleDocumentDownload(user:string,doc:string):Promise<{bytes:Uint8Array;ext:string}|null>{
 if(!vehicleDocumentStorageEnabled()||!uuid.test(user)||!uuid.test(doc))return null;
 const [rows]=await withUser(user,sql=>[sql`SELECT app.vehicle_document_download_ref(${doc}::uuid) AS data`]);
 const d=rows[0]?.data;const ext=extension(d?.mime);
 if(!d||!ext||!validKey(d.key,d.driver_id,d.vehicle_id,doc,ext)||!Number.isInteger(d.bytes)||d.bytes<1||d.bytes>MAX_DOC_BYTES||typeof d.sha256!=="string"||!(/^[0-9a-f]{64}$/).test(d.sha256))return null;
 const bytes=await getPrivateObject(d.key,d.bytes);if(!bytes||bytes.length!==d.bytes||sha(bytes)!==d.sha256||detectDocType(bytes)?.mime!==d.mime)return null;return {bytes,ext};
}
