import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { withUser } from "@/lib/db";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const digest=(token:string)=>createHash("sha256").update(token).digest("hex");
function tokenHash(value:unknown){
  if(typeof value!=="string"||value.length>60)return null;
  const token=value.trim().toLowerCase();
  return /^[a-f0-9]{48}$/.test(token)?digest(token):null;
}
export type LinkStatus="linked"|"invited"|"unlinked"|"no_email"|"no_contact";
export async function driverClientLinkState(driverId:string,clientId:string):Promise<LinkStatus>{
  if(!UUID.test(clientId))throw new Error("Client introuvable");
  const [rows]=await withUser(driverId,sql=>[sql`SELECT app.driver_client_link_state(${clientId}::uuid) AS status`]);
  const status=(rows as {status:LinkStatus}[])[0]?.status;
  if(!status)throw new Error("Rattachement indisponible");
  return status;
}
export async function createClientInvite(driverId:string,clientId:string,kind:"email"|"phone"="email"){
  if(!UUID.test(clientId))throw new Error("Client introuvable");
  const code=randomBytes(24).toString("hex");
  const [rows]=await withUser(driverId,sql=>[kind==="phone"?sql`SELECT app.invite_client_account_v2(${clientId}::uuid,${digest(code)}::text,${kind}::text) AS expiry`:sql`SELECT app.invite_client_account(${clientId}::uuid,${digest(code)}::text) AS expiry`]);
  const expiry=(rows as {expiry:string}[])[0]?.expiry;
  if(!expiry)throw new Error("Invitation indisponible");
  return {code,expiresAt:new Date(expiry)};
}
export async function revokeClientLink(driverId:string,clientId:string){
  if(!UUID.test(clientId))throw new Error("Client introuvable");
  await withUser(driverId,sql=>[sql`SELECT app.revoke_client_link(${clientId}::uuid)`]);
}
export async function previewClientInvite(userId:string,code:unknown,authenticatedEmail:string|null,authenticatedPhone?:string):Promise<string|null>{
  const hash=tokenHash(code);
  if(!hash)return null;
  const [rows]=await withUser(userId,sql=>[authenticatedPhone?sql`SELECT app.preview_client_invite_v2(${hash}::text,${authenticatedEmail}::text,${authenticatedPhone}::text) AS company`:sql`SELECT app.preview_client_invite(${hash}::text,${authenticatedEmail}::text) AS company`]);
  return (rows as {company:string|null}[])[0]?.company??null;
}
export async function claimClientInvite(userId:string,code:unknown,authenticatedEmail:string|null,authenticatedPhone?:string):Promise<"linked"|"invalid"|"already_linked">{
  const hash=tokenHash(code);
  if(!hash)return "invalid";
  const [rows]=await withUser(userId,sql=>[authenticatedPhone?sql`SELECT app.claim_client_invite_v2(${hash}::text,${authenticatedEmail}::text,${authenticatedPhone}::text) AS status`:sql`SELECT app.claim_client_invite(${hash}::text,${authenticatedEmail}::text) AS status`]);
  const r=(rows as {status:"linked"|"invalid"|"already_linked"}[])[0]?.status;
  if(!r)throw new Error("Rattachement indisponible");
  return r;
}
export async function passengerClientLink(userId:string){
  const [rows]=await withUser(userId,sql=>[sql`SELECT app.passenger_client_link() AS data`]);
  const data=(rows as {data:{company:string;slug:string;linked_at:string}|null}[])[0]?.data;
  return data?{company:data.company,slug:data.slug,linkedAt:new Date(data.linked_at)}:null;
}
export async function unlinkPassengerClient(userId:string){
  await withUser(userId,sql=>[sql`SELECT app.unlink_passenger_client()`]);
}
