import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb(),user=vi.fn();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
vi.mock("@/lib/admin-guard",()=>({adminIdOrNotFound:async()=>"admin-id"}));
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>user()}));
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
const invite="11111111-1111-4111-8111-111111111111",ref="RV-2612-004200";
const form=(cents="7000",ack="on")=>{const f=new FormData();f.set("reference",ref);f.set("invite",invite);f.set("cents",cents);f.set("ack",ack);return f;};
beforeEach(()=>{db.reset();vi.stubEnv("RELAIS_PILOT","1");user.mockResolvedValue({id:"passager-fictif",emailVerified:true,email:"passager@example.test"});});
afterEach(()=>vi.unstubAllEnvs());
describe("devis définitif réseau",()=>{
 it("ne traite pas un accord sans case explicite ni montant entier exact",async()=>{
  const {confirmPassengerQuoteAction}=await import("@/app/passager/courses/comparaison/actions");
  for(const f of [form("7000",""),form("7e3"),form("0")])expect(await confirmPassengerQuoteAction(null,f)).toMatchObject({error:expect.any(String)});
  expect(db.calls).toHaveLength(0);
 });
 it("enregistre uniquement l’accord du compte vérifié, sans attribuer de chauffeur",async()=>{
  const {confirmPassengerQuoteAction}=await import("@/app/passager/courses/comparaison/actions");
  user.mockResolvedValueOnce({id:"passager-fictif",emailVerified:false});expect(await confirmPassengerQuoteAction(null,form())).toMatchObject({error:expect.any(String)});expect(db.calls).toHaveLength(0);
  db.replies.push([[{status:"saved"}]]);expect(await confirmPassengerQuoteAction(null,form())).toMatchObject({info:expect.stringContaining("acceptation")});
  expect(db.calls[0]?.userId).toBe("passager-fictif");expect(db.calls[0]?.queries[0]?.values).toEqual([ref,invite,7000]);
 });
 it("un tarif différent déclenche la demande de nouveau devis, pas une confirmation",async()=>{
  const {confirmPassengerQuoteAction}=await import("@/app/passager/courses/comparaison/actions");
  db.replies.push([[{status:"price_changed"}]]);expect(await confirmPassengerQuoteAction(null,form())).toMatchObject({error:expect.stringContaining("nouveau devis")});
 });
 it("exige un accord distinct sur les deux montants exacts",async()=>{
  const {consentPassengerRepriceAction:action}=await import("@/app/passager/courses/comparaison/actions");
  const f=form("6500");f.set("previousCents","7000");
  const invalid=form("6500");invalid.set("previousCents","6500");
  expect(await action(null,invalid)).toMatchObject({error:expect.any(String)});expect(db.calls).toHaveLength(0);
  db.replies.push([[{status:"saved"}]]);expect(await action(null,f)).toMatchObject({info:expect.stringContaining("inchangé")});
  expect(db.calls[0]?.queries[0]?.values).toEqual([ref,invite,7000,6500]);
 });
 it("convertit uniquement l’accord exact et explicite après requalification",async()=>{
  const {replaceNetworkRepriceAction:action}=await import("./network-quote-actions");
  const f=form("6500");f.set("previousCents","7000");
  const noAck=form("6500","");noAck.set("previousCents","7000");
  expect(await action(null,noAck)).toMatchObject({error:expect.any(String)});expect(db.calls).toHaveLength(0);
  db.replies.push([[{status:"ineligible"}]]);expect(await action(null,f)).toMatchObject({error:expect.stringContaining("critères")});
  db.replies.push([[{status:"sent"}]]);expect(await action(null,f)).toMatchObject({info:expect.stringContaining("acceptation")});
  expect(db.calls[1]?.userId).toBe("admin-id");expect(db.calls[1]?.queries[0]?.values).toEqual([ref,invite,7000,6500]);
 });
 it("l’administrateur envoie seulement la proposition exacte",async()=>{
  const {sendNetworkQuoteOfferAction}=await import("./network-quote-actions");
  expect(await sendNetworkQuoteOfferAction(null,form("7000",""))).toMatchObject({error:expect.any(String)});expect(db.calls).toHaveLength(0);
  db.replies.push([[{status:"sent"}]]);expect(await sendNetworkQuoteOfferAction(null,form())).toMatchObject({info:expect.stringContaining("acceptation")});
  expect(db.calls[0]?.userId).toBe("admin-id");expect(db.calls[0]?.queries[0]?.values).toEqual([ref,invite,7000]);
 });
 it("refuse si le chauffeur est devenu inéligible",async()=>{
  const {sendNetworkQuoteOfferAction}=await import("./network-quote-actions");
  db.replies.push([[{status:"ineligible"}]]);expect(await sendNetworkQuoteOfferAction(null,form())).toMatchObject({error:expect.stringContaining("critères")});
 });
});
