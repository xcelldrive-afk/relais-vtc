import "server-only";
import {withUser,sqlOwner} from "@/lib/db";
import {listVehicleDocuments,vehicleDocumentDownload,vehicleDocumentStorageEnabled} from "./vehicle-documents";
import {vehicleComplianceLabels,vehicleDocumentKinds,type VehicleCompliance,type VehicleDocumentKind,type VehicleComplianceState} from "./vehicle-document-kinds";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type ReviewInput={doc:string;vehicle:string;make:string;model:string;plate:string;decision:string;note:string;confirm:string};
export type ReviewResult="approved"|"rejected"|"stale"|"unavailable"|"invalid";
export async function reviewVehicleDocument(admin:string,driver:string,input:ReviewInput):Promise<ReviewResult>{
 if(!vehicleDocumentStorageEnabled()||!uuid.test(admin)||!uuid.test(driver)||!uuid.test(input.doc)||!uuid.test(input.vehicle))return "unavailable";
 const note=input.note.trim();if((input.decision!=="approve"&&input.decision!=="reject")||input.confirm!=="yes"||note.length>300||(input.decision==="reject"&&!note))return "invalid";
 const d=(await listVehicleDocuments(admin,driver)).find(x=>x.id===input.doc&&x.vehicleId===input.vehicle);if(!d||d.status==="uploading")return "unavailable";
 if(d.status!=="submitted"||!d.isCurrent||d.make!==input.make||d.model!==input.model||(d.plate??"")!==input.plate)return "stale";
 const file=await vehicleDocumentDownload(admin,input.doc);if(!file)return "unavailable";
 const result=await sqlOwner()`SELECT app.review_vehicle_document(${admin}::uuid,${driver}::uuid,${input.vehicle}::uuid,${input.doc}::uuid,${input.decision==="approve"},${note},${input.make},${input.model},${d.plate}) AS result`;
 const r=result[0]?.result;return r==="approved"||r==="rejected"||r==="stale"||r==="invalid"?r:"unavailable";
}
export async function listVehicleCompliance(user:string,driver:string):Promise<VehicleCompliance[]>{
 if(!uuid.test(driver))throw Error("Dossier indisponible");const [rows]=await withUser(user,sql=>[sql`SELECT * FROM app.vehicle_document_compliance(${driver}::uuid)`]);
 return rows.map(r=>{if(!uuid.test(r.vehicle_id)||typeof r.make!=="string"||typeof r.model!=="string"||!(r.plate===null||typeof r.plate==="string")||typeof r.is_active!=="boolean"||!r.states)throw Error("Dossier indisponible");
 const states={} as Record<VehicleDocumentKind,VehicleComplianceState>;for(const k of Object.keys(vehicleDocumentKinds) as VehicleDocumentKind[]){if(!Object.hasOwn(vehicleComplianceLabels,r.states[k]))throw Error("Dossier indisponible");states[k]=r.states[k];}
 return {vehicleId:r.vehicle_id,make:r.make,model:r.model,plate:r.plate,active:r.is_active,states};});
}

export type RegistrationInput={doc:string;vehicle:string;make:string;model:string;plate:string;firstRegisteredOn:string;confirm:string};
export type RegistrationResult="saved"|"same"|"invalid"|"stale"|"unavailable";
export async function confirmVehicleRegistration(_admin:string,_driver:string,_input:RegistrationInput):Promise<RegistrationResult>{return "unavailable";}
