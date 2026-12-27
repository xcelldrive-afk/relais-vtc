import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
vi.mock("@/lib/admin-guard",()=>({adminIdOrNotFound:async()=>"admin-id"}));
vi.mock("@/lib/driver-guard",()=>({driverIdOrRedirect:async()=>"driver-id"}));
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
const invite="11111111-1111-4111-8111-111111111111",ref="RV-2612-004200";
const form=(cents="6500",ack="on")=>{const f=new FormData();f.set("reference",ref);f.set("invite",invite);f.set("cents",cents);f.set("ack",ack);return f;};
beforeEach(()=>{db.reset();vi.stubEnv("RELAIS_PILOT","1");});
afterEach(()=>vi.unstubAllEnvs());
describe("contrôle du choix réseau",()=>{
 it("le référent doit accepter précisément le montant",async()=>{
  const {reviewNetworkQuoteAction}=await import("@/app/espace/courses/[id]/network-publication-action");
  for(const f of [form("6500",""),form("6e3"),form("0")])expect(await reviewNetworkQuoteAction(null,f)).toMatchObject({error:expect.any(String)});
  expect(db.calls).toHaveLength(0);
  db.replies.push([[{status:"saved"}]]);expect(await reviewNetworkQuoteAction(null,form())).toMatchObject({info:expect.any(String)});
  expect(db.calls[0]?.userId).toBe("driver-id");expect(db.calls[0]?.queries[0]?.values).toEqual([ref,invite,6500]);
 });
 it("l’administrateur ne confirme pas une course si le chauffeur est devenu inéligible",async()=>{
  const {checkNetworkQuoteAction}=await import("./network-quote-actions");
  db.replies.push([[{status:"ineligible"}]]);expect(await checkNetworkQuoteAction(null,form())).toMatchObject({error:expect.stringContaining("critères")});
  expect(db.calls[0]?.userId).toBe("admin-id");expect(db.calls[0]?.queries[0]?.values).toEqual([ref,invite,6500]);
 });
 it("un contrôle réussi ne dit pas que l’offre a été envoyée",async()=>{
  const {checkNetworkQuoteAction}=await import("./network-quote-actions");
  db.replies.push([[{status:"checked"}]]);expect(await checkNetworkQuoteAction(null,form())).toMatchObject({info:expect.stringContaining("Aucune offre")});
 });
});
