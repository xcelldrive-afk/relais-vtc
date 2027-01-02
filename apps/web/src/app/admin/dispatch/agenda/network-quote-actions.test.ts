import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
vi.mock("@/lib/admin-guard",()=>({adminIdOrNotFound:async()=>"admin-id"}));
vi.mock("@/lib/driver-guard",()=>({driverIdOrRedirect:async()=>"driver-id"}));
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
const a="11111111-1111-4111-8111-111111111111",b="22222222-2222-4222-8222-222222222222";
const ref="RV-2612-004200";
const open=(targets:string[],ack="on")=>{const f=new FormData();f.set("reference",ref);f.set("ack",ack);targets.forEach(t=>f.append("target",t));return f;};
const reply=(amount:string,mode="quote")=>{const f=new FormData();f.set("invite",a);f.set("amount",amount);f.set("mode",mode);f.set("ack","on");return f;};
beforeEach(()=>{db.reset();vi.stubEnv("RELAIS_PILOT","1");});
afterEach(()=>vi.unstubAllEnvs());
describe("comparaison des offres réseau",()=>{
 it("ne transmet pas de cible répétée ou unique",async()=>{
  const {openNetworkRoundAction}=await import("./network-quote-actions");
  for(const targets of [[a],[a,a],[a,b,"invalide"]])expect(await openNetworkRoundAction(null,open(targets))).toMatchObject({error:expect.any(String)});
  expect(db.calls).toHaveLength(0);
 });
 it("enregistre seulement le tour interne autorisé",async()=>{
  const {openNetworkRoundAction}=await import("./network-quote-actions");
  db.replies.push([[{id:a}]]);
  expect(await openNetworkRoundAction(null,open([a,b]))).toMatchObject({info:expect.any(String)});
  expect(db.calls[0]?.userId).toBe("admin-id");
  expect(db.calls[0]?.queries[0]?.values).toEqual([ref,[a,b]]);
 });
 it("convertit le montant français en centimes sans faire d’encaissement",async()=>{
  const {answerNetworkQuoteAction}=await import("@/app/espace/propositions/comparaison/actions");
  db.replies.push([[{status:"saved"}]]);
  expect(await answerNetworkQuoteAction(null,reply("65,26"))).toMatchObject({info:expect.any(String)});
  expect(db.calls[0]?.userId).toBe("driver-id");
  expect(db.calls[0]?.queries[0]?.values).toEqual([a,6526]);
 });
 it.each(["","1e2","0","12.345","-4","10000.01"])("refuse les montants invalides %j",async amount=>{
  const {answerNetworkQuoteAction}=await import("@/app/espace/propositions/comparaison/actions");
  expect(await answerNetworkQuoteAction(null,reply(amount))).toMatchObject({error:expect.any(String)});
  expect(db.calls).toHaveLength(0);
 });
 it("refus explicitement choisi : transmet null sans prix",async()=>{
  const {answerNetworkQuoteAction}=await import("@/app/espace/propositions/comparaison/actions");
  db.replies.push([[{status:"saved"}]]);
  expect(await answerNetworkQuoteAction(null,reply("","decline"))).toMatchObject({info:expect.any(String)});
  expect(db.calls[0]?.queries[0]?.values).toEqual([a,null]);
 });
});
