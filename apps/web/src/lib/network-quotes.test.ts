import {beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
const {getNetworkQuoteComparison,getNetworkQuoteInvites}=await import("./network-quotes");
const user="11111111-1111-4111-8111-111111111111",ref="RV-2612-004200";
const base={id:user,reference:ref,expires_at:"2026-12-23T09:30:00+00:00",pickup_at:"2026-12-24T11:00:00+00:00",pickup:"Gare fictive",dropoff:"Aéroport fictif",passengers:2,luggage:1,category:"berline",distance_m:10000,duration_s:1800,options:{},commission_bp:0,answered_at:null,total_cents:null,net_cents:null};
beforeEach(()=>db.reset());
describe("lecture de comparaison réseau",()=>{
 it("ne transmet que les invitations du compte vérifié et les champs attendus",async()=>{
  db.replies.push([[{data:[{...base,client_id:"secret",phone:"+33600000002",other_offers:[9000]}]}]]);
  const rows=await getNetworkQuoteInvites(user);
  expect(rows).toEqual([base]);
  expect(db.calls[0]?.userId).toBe(user);
  expect(db.calls[0]?.queries[0]?.text).toContain("app.my_network_quote_invites()");
 });
 it("refuse un montant invalide ou un état mal formé",async()=>{
  db.replies.push([[{data:[{...base,total_cents:-1}]}]],[[{data:{state:"factice"}}]]);
  await expect(getNetworkQuoteInvites(user)).rejects.toThrow();
  await expect(getNetworkQuoteComparison(user,ref)).rejects.toThrow();
 });
 it("lit une comparaison sans tour, sans inventer des offres",async()=>{
  const data={state:"none",round_id:null,expires_at:null,commission_bp:null,items:[]};
  db.replies.push([[{data}]]);
  expect(await getNetworkQuoteComparison(user,ref)).toEqual(data);
 });
 it("référence mal formée : aucune requête",async()=>{
  expect(await getNetworkQuoteComparison(user,"bad")).toBeNull();
  expect(db.calls).toHaveLength(0);
 });
});
