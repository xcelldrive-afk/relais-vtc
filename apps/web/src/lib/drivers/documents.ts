/**
 * Pièces justificatives du chauffeur (carte VTC, permis, registre VTC, assurance RC, Kbis, carte grise, contrôle technique).
 * PDF, JPEG ou PNG reconnus à leur contenu, 4 Mo au plus, dans le stockage privé sous « documents-chauffeur/<chauffeur>/ ».
 * Téléchargement serveur borné, seulement si la base laisse voir la pièce (le chauffeur, ou XCELL).
 * La validation est faite par XCELL (app.admin_review_document, migration 0022).
 */
import { randomUUID } from "node:crypto";
import { toParisLocal } from "@relais/shared";
import { withUser } from "@/lib/db";
import { deleteObject, putObject, getPrivateObjectUpTo, storageConfigured } from "@/lib/storage";
import {isDriverPilot,PILOT_BRANCH} from "@/lib/pilot-config";
import { DOC_KINDS, MAX_DOC_BYTES, type DocKind } from "@/lib/drivers/document-kinds";

export { MAX_DOC_BYTES } from "@/lib/drivers/document-kinds";
export type DocStatus = "submitted" | "approved" | "rejected";
export type DocState = DocStatus | "expiring" | "expired";

export class DriverDocError extends Error {
  constructor(public readonly reason: "storage_off" | "kind" | "type" | "size" | "expires" | "not_found" | "upload_failed" | "upload_uncertain") {
    super(`Pièce : ${reason}`);
    this.name = "DriverDocError";
  }
}

export type DriverDoc = {
  id: string; kind: DocKind; mime: string; expiresOn: string | null; status: DocStatus; note: string | null; uploadedAt: Date; state: DocState;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const starts = (b: Uint8Array, sig: number[]) => sig.every((v, i) => b[i] === v);

export function detectDocType(b: Uint8Array): { mime: string; ext: string } | null {
  if (b.length >= 5 && starts(b, [0x25, 0x50, 0x44, 0x46, 0x2d])) return { mime: "application/pdf", ext: "pdf" };
  if (b.length >= 3 && starts(b, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg" };
  if (b.length >= 8 && starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: "image/png", ext: "png" };
  return null;
}

/** État affiché : une pièce validée qui expire dans 30 jours ou moins est « à renouveler », une date passée « expirée ». */
export function docState(d: { status: DocStatus; expiresOn: string | null }, now: Date = new Date()): DocState {
  if (d.status !== "approved" || !d.expiresOn) return d.status;
  const today = toParisLocal(now).slice(0, 10);
  if (d.expiresOn < today) return "expired";
  const soon = toParisLocal(new Date(now.getTime() + 30 * 86_400_000)).slice(0, 10);
  return d.expiresOn <= soon ? "expiring" : "approved";
}

const isKind = (v: string): v is DocKind => Object.hasOwn(DOC_KINDS,v);

/** La recette du coffre ne rend pas les dépôts accessibles sans ouverture distincte du pilote. */
export function driverDocumentUploadEnabled():boolean {
 const env=process.env;
 if(env.VERCEL_ENV==="preview"||isDriverPilot(env))return env.VERCEL_ENV==="preview"&&isDriverPilot(env)&&env.VERCEL_GIT_COMMIT_REF===PILOT_BRANCH&&env.RELAIS_PILOT_DRIVER_DOCS==="1"&&storageConfigured();
 return storageConfigured();
}

/** A SQLSTATE proving that PostgreSQL rejected the transaction, not a lost HTTP response. */
function confirmedRejection(error:unknown):boolean{
 const code=(error as {code?:unknown}|null)?.code;
 return typeof code==="string"&&(/^(22|23|42)[0-9A-Z]{3}$/.test(code)||code==="40001"||code==="40P01");
}
/** This key was generated for this call alone. Cleanup is never retried automatically. */
async function cleanFailedUpload(key:string):Promise<never>{
 try{await deleteObject(key);}
 catch{throw new DriverDocError("upload_uncertain");}
 throw new DriverDocError("upload_failed");
}
export async function addDocument(driverId: string, input: { kind: string; expiresOn: string; bytes: Uint8Array }, now: Date = new Date()): Promise<string> {
 if(!UUID.test(driverId)) throw new DriverDocError("not_found");
 if(!isKind(input.kind)) throw new DriverDocError("kind");
 const expires=input.expiresOn.trim();
 if(expires!==""){
  const parsed=new Date(expires+"T00:00:00Z");
  if(!DAY.test(expires)||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==expires||expires<toParisLocal(now).slice(0,10))throw new DriverDocError("expires");
 }
 if(input.bytes.length>MAX_DOC_BYTES)throw new DriverDocError("size");
 const type=detectDocType(input.bytes);
 if(!type)throw new DriverDocError("type");
 if(!driverDocumentUploadEnabled())throw new DriverDocError("storage_off");
 const id=randomUUID(),key=`documents-chauffeur/${driverId}/${id}.${type.ext}`;
 const expiry=expires===""?null:expires;
 try{await putObject(key,input.bytes,type.mime);}
 catch{
  // SQL hasn't started, so a failed upload cannot be referenced by a committed row.
  return cleanFailedUpload(key);
 }
 try{
  await withUser(driverId,sql=>[
   sql`INSERT INTO app.driver_documents (driver_id,kind,storage_key,mime,expires_on)
       VALUES (${driverId},${input.kind},${key},${type.mime},${expiry})`
  ]);
 }catch(error){
  // The HTTP response can be lost after the INSERT commits. Never erase such a file.
  let rows:unknown;
  try{
   [rows]=await withUser(driverId,sql=>[
    sql`SELECT driver_id,storage_key,kind,mime,to_char(expires_on,'YYYY-MM-DD') AS expires_on
         FROM app.driver_documents WHERE driver_id=${driverId}::uuid AND storage_key=${key}`
   ]);
  }catch{throw new DriverDocError("upload_uncertain");}
  if(Array.isArray(rows)&&rows.length===1){
   const r=rows[0] as Record<string,unknown>;
   if(r?.driver_id===driverId&&r.storage_key===key&&r.kind===input.kind&&r.mime===type.mime&&r.expires_on===expiry)return id;
  }
  // An absent row immediately after a generic network failure does not rule out a late commit.
  if(Array.isArray(rows)&&rows.length===0&&confirmedRejection(error))return cleanFailedUpload(key);
  throw new DriverDocError("upload_uncertain");
 }
 return id;
}

export async function removeDocument(driverId: string, docId: string): Promise<void> {
  if (!UUID.test(docId)) throw new DriverDocError("not_found");
  const [rows] = await withUser(driverId, (sql) => [
    sql`DELETE FROM app.driver_documents WHERE id = ${docId} AND driver_id = ${driverId} RETURNING storage_key`,
  ]);
  const r = (rows as { storage_key: string }[])[0];
  if (!r) throw new DriverDocError("not_found");
  if (storageConfigured()) await deleteObject(r.storage_key).catch(() => undefined);
}


type Row = { id: string; kind: DocKind; mime: string; expires_on: string | Date | null; status: DocStatus; review_note: string | null; uploaded_at: string | Date };

const toDay = (v: string | Date | null) => (v === null ? null : typeof v === "string" ? v.slice(0, 10) : v.toISOString().slice(0, 10));

/** Dernière pièce de chaque type d'un chauffeur (lisible par lui, ou par XCELL). */
export async function listDocuments(userId: string, now: Date = new Date(), driverId: string = userId): Promise<DriverDoc[]> {
  const [rows] = await withUser(userId, (sql) => [
    sql`SELECT DISTINCT ON (kind) id, kind, mime, expires_on, status, review_note, uploaded_at
        FROM app.driver_documents WHERE driver_id = ${driverId} ORDER BY kind, uploaded_at DESC,id DESC`,
  ]);
  return (rows as Row[]).map((r) => {
    const d = { status: r.status, expiresOn: toDay(r.expires_on) };
    return {
      id: r.id, kind: r.kind, mime: r.mime, expiresOn: d.expiresOn, status: r.status, note: r.review_note,
      uploadedAt: new Date(r.uploaded_at), state: docState(d, now),
    };
  });
}

const mimeForExtension={pdf:"application/pdf",jpg:"image/jpeg",png:"image/png"} as const;
/** Téléchargement sans adresse signée client, limité à la pièce lisible via les règles SQL. */
export async function documentDownload(userId:string,docId:string):Promise<{bytes:Uint8Array;ext:string}|null>{
 if(!UUID.test(userId)||!UUID.test(docId)||!storageConfigured())return null;
 const [rows]=await withUser(userId,sql=>[sql`SELECT driver_id,storage_key,mime FROM app.driver_documents WHERE id = ${docId}::uuid`]);
 const r=(rows as {driver_id?:unknown;storage_key?:unknown;mime?:unknown}[])[0];
 if(!r||typeof r.driver_id!=="string"||!UUID.test(r.driver_id)||typeof r.storage_key!=="string")return null;
 const m=/^documents-chauffeur\/([a-f0-9-]{36})\/([a-f0-9-]{36})\.(pdf|jpg|png)$/.exec(r.storage_key);
 if(!m||m[1]!==r.driver_id||!UUID.test(m[2]!)||mimeForExtension[m[3] as keyof typeof mimeForExtension]!==r.mime)return null;
 const bytes=await getPrivateObjectUpTo(r.storage_key,MAX_DOC_BYTES);
 if(!bytes||detectDocType(bytes)?.mime!==r.mime)return null;
 return {bytes,ext:m[3]!};
}
