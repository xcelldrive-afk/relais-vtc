import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb(),getUser=vi.fn();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>getUser()}));
vi.mock("@/lib/driver-guard",()=>({driverIdOrRedirect:async()=>"referent-id"}));
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")},redirect:()=>{throw Error("REDIRECT")}}));
const invite="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222",ref="RV-2612-004200";
const passenger=(cents="6500",ack="on")=>{const f=new FormData();f.set("reference",ref);f.set("invite",invite);f.set("cents",cents);f.set("ack",ack);return f;};
const owner=(targets:string[],ack="on")=>{const f=new FormData();f.set("reference",ref);f.set("ack",ack);targets.forEach(t=>f.append("invite",t));return f;};
beforeEach(()=>{db.reset();getUser.mockResolvedValue({id:"verified-passenger",emailVerified:true,email:"passager@example.test"});vi.stubEnv("RELAIS_PILOT","1");});
afterEach(()=>vi.unstubAllEnvs());
describe("choix privé du passager",()=>{
 it("utilise le compte vérifié et le prix explicitement choisi",async()=>{
   const {choosePassengerQuoteAction}=await import("./actions");db.replies.push([[{status:"saved"}]]);
   expect(await choosePassengerQuoteAction(null,passenger())).toMatchObject({info:expect.any(String)});
   expect(db.calls[0]?.userId).toBe("verified-passenger");expect(db.calls[0]?.queries[0]?.values).toEqual([ref,invite,6500]);
 });
 it("refuse un compte non vérifié sans requête",async()=>{
   getUser.mockResolvedValue({id:"unexpected",emailVerified:false,email:"passager@example.test"});
   const {choosePassengerQuoteAction}=await import("./actions");
   expect(await choosePassengerQuoteAction(null,passenger())).toMatchObject({error:expect.any(String)});expect(db.calls).toHaveLength(0);
 });
 it.each(["","-1","12.5","6500e0","1000001"])("refuse le montant invalide %s",async cents=>{
   const {choosePassengerQuoteAction}=await import("./actions");
   expect(await choosePassengerQuoteAction(null,passenger(cents))).toMatchObject({error:expect.any(String)});
   expect(db.calls).toHaveLength(0);
 });
 it("refuse la validation implicite",async()=>{
   const {choosePassengerQuoteAction}=await import("./actions");
   expect(await choosePassengerQuoteAction(null,passenger("6500",""))).toMatchObject({error:expect.any(String)});expect(db.calls).toHaveLength(0);
 });
 it("le référent publie seulement les invitations distinctes qu’il a sélectionnées",async()=>{
   const {publishQuotesAction}=await import("@/app/espace/courses/[id]/network-publication-action");
   expect(await publishQuotesAction(null,owner([invite,invite]))).toMatchObject({error:expect.any(String)});
   expect(db.calls).toHaveLength(0);db.replies.push([[{status:"published"}]]);
   expect(await publishQuotesAction(null,owner([invite,other]))).toMatchObject({info:expect.any(String)});
   expect(db.calls[0]?.userId).toBe("referent-id");expect(db.calls[0]?.queries[0]?.values).toEqual([ref,[invite,other]]);
 });
});
