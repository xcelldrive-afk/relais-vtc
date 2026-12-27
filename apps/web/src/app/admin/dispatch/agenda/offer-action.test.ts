import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
vi.mock("@/lib/admin-guard",()=>({adminIdOrNotFound:async()=>"admin-id"}));
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
vi.mock("next/navigation",()=>({notFound:()=>{throw new Error("NOT_FOUND")}}));
const {sendPilotOffer}=await import("./offer-action");
const f=(commission:string)=>{const d=new FormData();Object.entries({reference:"RV-2612-004200",driver:"11111111-1111-4111-8111-111111111111",commission,net:"6526",ack:"on"}).forEach(([k,v])=>d.set(k,v));return d;};
beforeEach(()=>{db.reset();vi.stubEnv("RELAIS_PILOT","1");});
afterEach(()=>vi.unstubAllEnvs());
describe("offre administration",()=>{
  it("accepte une commission explicite nulle",async()=>{
    db.replies.push([[{status:"sent"}]]);
    expect(await sendPilotOffer(null,f("0"))).toMatchObject({info:expect.any(String)});
    expect(db.calls[0]!.queries[0]!.values).toContain("0");
  });
  it.each(["","100","2001","00","-1"])("refuse une valeur incorrecte %j",async commission=>{
    expect(await sendPilotOffer(null,f(commission))).toMatchObject({error:expect.any(String)});
    expect(db.calls).toHaveLength(0);
  });
});
