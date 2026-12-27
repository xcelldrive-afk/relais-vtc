import { afterEach,beforeEach,describe,expect,it,vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";
const db=createFakeDb(),guard=vi.fn();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
vi.mock("@/lib/driver-guard",()=>({driverIdOrRedirect:()=>guard()}));
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
const { saveDispatchCommissionAction }=await import("./commission-actions");
const B="22222222-2222-2222-2222-222222222222";
const f=(value:string)=>{const a=new FormData();a.set("commission",value);return a;};
beforeEach(()=>{db.reset();guard.mockResolvedValue("driver-id");vi.stubEnv("RELAIS_PILOT","1");});
afterEach(()=>vi.unstubAllEnvs());
describe("commission choisie par le chauffeur",()=>{
  it("choix zéro enregistre zéro et rien d'autre",async()=>{
    db.replies.push([[{status:"saved"}]]);
    expect(await saveDispatchCommissionAction(B,null,f("0"))).toMatchObject({info:expect.any(String)});
    expect(db.calls[0]!.userId).toBe("driver-id");
    expect(db.calls[0]!.queries[0]!.values).toEqual([B,0]);
  });
  it.each(["","5e0","1","21","-1"])("refuse un taux non autorisé %j",async value=>{
    expect(await saveDispatchCommissionAction(B,null,f(value))).toMatchObject({error:expect.any(String)});
    expect(db.calls).toHaveLength(0);
  });
  it("offre ouverte : refus sans écraser le choix",async()=>{
    db.replies.push([[{status:"locked"}]]);
    expect(await saveDispatchCommissionAction(B,null,f("15"))).toMatchObject({error:expect.stringContaining("offre")});
  });
});
